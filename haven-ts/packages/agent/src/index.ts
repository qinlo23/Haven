import {
  Annotation,
  Command,
  END,
  START,
  StateGraph,
  MemorySaver,
  interrupt,
  isInterrupted,
} from "@langchain/langgraph";
import { randomUUID } from "node:crypto";
import { settings } from "@haven/config";
import { openStore, type Store } from "@haven/database";
import { emergency, filterOutput, trend, validatePressure } from "@haven/core";
import { modelDecision, type SessionReply } from "@haven/shared";
import { deepseek, type Model } from "./model.ts";

const help =
  "输入 /consent 查看隐私说明，输入“血压 120/80”记录读数，/trend 查看七日趋势，/delete 删除个人数据。/ask 加空格和问题会将该问题发送给 DeepSeek。";
const policy =
  "同意后在本机保存血压、同意记录和去标识操作日志。/delete 可删除个人数据，保留去标识审计。输入 /agree 同意本地存储。";
const state = Annotation.Root({
  text: Annotation<string>(),
  measured: Annotation<number>(),
  reply: Annotation<string>(),
});

// Each turn owns its checkpoint. Interrupts replay this node, so never write before interrupt().
function createTurn(store: Store, model?: Model) {
  const consent = store.consentKey();
  const config = { configurable: { thread_id: randomUUID() } };
  const graph = new StateGraph(state)
    .addNode("execute", async ({ text, measured }) => {
      if (consent !== store.consentKey())
        return { reply: "同意记录已变更，操作已取消。" };
      if (text === "/delete") {
        if (!interrupt("将删除本人的健康数据、草稿和同意记录，无法撤销。"))
          return { reply: "已取消删除。" };
        store.deleteData();
        return { reply: "已删除个人数据。" };
      }
      if (!store.consented()) return { reply: policy };
      const match =
        /^(?:记录)?(?:血压)?\s*(\d{1,3})\s*[/／]\s*(\d{1,3})\s*(?:mmhg)?$/i.exec(
          text,
        );
      if (match) {
        const s = Number(match[1]),
          d = Number(match[2]);
        const reading = validatePressure(s, d);
        if (!reading) return { reply: "血压读数无效，请核对后重新输入。" };
        const pair = s + "/" + d + " mmHg";
        if (reading.confirm) {
          const warning = reading.severe
            ? "属于严重异常范围。请确认测量是否正确。如确认无误，建议立即就医。"
            : "这个数值偏高，确认无误吗？";
          if (!interrupt("您输入的血压值为 " + pair + "，" + warning))
            return { reply: "已取消记录。" };
          if (Date.now() - measured > 86400000)
            return { reply: "确认已过期，请重新输入。" };
        }
        return {
          reply: store.record(s, d, reading.abnormal, measured)
            ? "已记录血压 " + pair + "。"
            : "一分钟内已有相同读数，未重复记录。",
        };
      }
      if (text === "/trend" || text === "七日趋势")
        return { reply: trend(store.recent()) };
      // Only explicitly prefixed messages leave this device. Model has no write tools.
      if (!text.startsWith("/ask ")) return { reply: help };
      if (!model)
        return { reply: "未配置 DeepSeek，本地记录和趋势功能仍可使用。" };
      try {
        const decision = modelDecision.parse(await model(text.slice(5)));
        return {
          reply:
            decision.tool === "get_seven_day_trend"
              ? trend(store.recent())
              : filterOutput(decision.text),
        };
      } catch {
        return { reply: "模型暂时不可用，未执行写入。" };
      }
    })
    .addEdge(START, "execute")
    .addEdge("execute", END)
    .compile({ checkpointer: new MemorySaver() });
  return (input: string | boolean) =>
    graph.invoke(
      typeof input === "string"
        ? { text: input, measured: Date.now() }
        : new Command({ resume: input }),
      config,
    );
}

export function createSession(store: Store, model?: Model) {
  let pending: ReturnType<typeof createTurn> | undefined;
  let prompt = "";
  let failed = false;
  let queue = Promise.resolve();
  function response(text: string): SessionReply {
    return { text, pending: !!pending, failed };
  }
  async function run(text: string) {
    const urgent = emergency(text);
    if (urgent) return response(urgent);
    if (failed) return response("会话已停止，请核实数据后重新开始。");
    const action = text === "/approve" || text === "/reject";
    if (pending && !action) return response(prompt);
    if (!pending) {
      if (action) return response("当前没有待确认操作。");
      if (text === "/help" || text === "/hello") return response(help);
      if (text === "/consent")
        return response((store.consented() ? "已同意。" : "") + policy);
      if (text === "/agree") {
        store.consent();
        return response("已同意本地存储。" + help);
      }
    }
    const turn = pending ?? createTurn(store, model);
    const result = await turn(action ? text === "/approve" : text);
    const request = isInterrupted(result) ? result.__interrupt__[0] : undefined;
    pending = request ? turn : undefined;
    if (request) {
      prompt = String(request.value) + " 输入 /approve 确认，/reject 取消。";
      return response(prompt);
    }
    return response(result.reply);
  }
  return {
    send(input: string) {
      const result = queue
        .then(() => run(input.trim()))
        .catch(() => {
          failed = true;
          pending = undefined;
          return response("本次运行未完成，请核实数据后重新开始。");
        });
      queue = result.then(() => {});
      return result;
    },
  };
}
export function createRuntime() {
  const config = settings();
  const model = deepseek(config);
  const store = openStore(config);
  return { session: () => createSession(store, model), close: store.close };
}
