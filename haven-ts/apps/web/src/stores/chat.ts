import { send } from "../services/haven";
import { defineStore } from "pinia";
import { ref } from "vue";
import { useCharacter } from "./character";
import { reply, taps } from "../services/mock";
export const useChat = defineStore("chat", () => {
  const ds = useCharacter();
  const mock = import.meta.env.VITE_CHAT_MODE === "mock";
  let controller: AbortController | undefined;
  const greeting = !mock
    ? "嗨，我是健健。输入 /help 查看本地功能。"
    : "嗨，我是 DS！今天过得怎么样呀？";
  const message = ref(greeting),
    user = ref(""),
    busy = ref(false);
  let timer: number,
    count = 0;
  function stop() {
    if (controller) {
      controller.abort();
      controller = undefined;
      message.value = "已停止接收。操作可能已执行，请先核实记录。";
    }
    clearTimeout(timer);
    busy.value = false;
    user.value = "";
    message.value ||= "我在听～";
    ds.perform("IDLE", "neutral", "idle");
  }
  async function talk(text = "") {
    if (busy.value) return;
    clearTimeout(timer);
    if (text && !mock) {
      const active = (controller = new AbortController());
      busy.value = true;
      user.value = text;
      message.value = "";
      ds.perform("THINKING", "thinking", "tilt_head");
      try {
        const result = await send(text, active.signal);
        if (controller !== active) return;
        message.value = result.text;
        ds.perform("SPEAKING", "neutral", "nod");
        timer = window.setTimeout(stop, 2400);
      } catch {
        if (controller !== active) return;
        message.value = "连接未完成，请核实操作结果后再试。";
        ds.perform("IDLE", "neutral", "idle");
      } finally {
        if (controller === active) {
          controller = undefined;
          busy.value = false;
          user.value = "";
        }
      }
      return;
    }
    const [state, face, motion, line] = text
      ? reply(text)
      : taps[count++ % taps.length];
    busy.value = true;
    user.value = text;
    message.value = "";
    ds.perform("THINKING", "thinking", "tilt_head");
    timer = window.setTimeout(
      () => {
        ds.perform("SPEAKING", face, motion);
        const type = () => {
          message.value += line[message.value.length];
          if (message.value.length < line.length)
            timer = window.setTimeout(type, 65);
          else {
            busy.value = false;
            user.value = "";
            ds.state = state;
            timer = window.setTimeout(stop, 2400);
          }
        };
        type();
      },
      text ? 750 : 100,
    );
  }
  return { mock, message, user, busy, stop, talk };
});
