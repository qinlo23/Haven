import { Readable } from "node:stream";
import Fastify from "fastify";
import { chatRequest } from "@haven/shared";
import { createRuntime } from "@haven/agent";

export function createServer(runtime = createRuntime()) {
  const app = Fastify({ bodyLimit: 16384 });
  const sessions = new Map<
    string,
    { session: ReturnType<typeof runtime.session>; last: number; busy: boolean }
  >();
  const cleanup = setInterval(() => {
    for (const [key, item] of sessions)
      if (!item.busy && Date.now() - item.last > 1800000) sessions.delete(key);
  }, 60000).unref();
  app.addHook("onClose", async () => {
    clearInterval(cleanup);
    sessions.clear();
    runtime.close();
  });
  app.post("/api/chat", async (req, res) => {
    if (
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? "") ||
      req.headers["x-haven"] !== "1"
    )
      return res.code(403).send();
    const parsed = chatRequest.safeParse(req.body);
    if (!parsed.success) return res.code(400).send();
    const { session: key, text } = parsed.data;
    let item = sessions.get(key);
    if (!item) {
      if (sessions.size >= 100) return res.code(429).send();
      item = { session: runtime.session(), last: Date.now(), busy: false };
      sessions.set(key, item);
    }
    if (item.busy) return res.code(409).send();
    item.busy = true;
    res.header("Cache-Control", "no-store");
    const active = item;
    const reply = active.session.send(text).finally(() => {
      active.busy = false;
      active.last = Date.now();
    });
    if (req.headers.accept !== "text/event-stream") return await reply;
    async function* events() {
      yield "event: thinking\ndata: {}\n\n";
      yield "event: reply\ndata: " + JSON.stringify(await reply) + "\n\n";
    }
    return res.type("text/event-stream").send(Readable.from(events()));
  });
  return app;
}
