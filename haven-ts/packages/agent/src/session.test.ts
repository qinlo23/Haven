import { afterEach, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { openStore } from "@haven/database";
import { validatePressure } from "@haven/core";
import { createSession } from "./index.ts";

const close: (() => void)[] = [];
function open(file = ":memory:", owner = "test") {
  const store = openStore({ file, owner });
  close.push(store.close);
  return store;
}
afterEach(() => {
  while (close.length) close.pop()!();
  vi.useRealTimers();
});

it.each([
  [59, 30, null],
  [300, 200, "severe"],
  [301, 80, null],
  [110, 110, null],
  [110, 29, null],
  [119, 79, "normal"],
  [120, 80, "high_normal"],
  [140, 90, "grade_1"],
  [160, 85, "grade_2"],
  [180, 110, "grade_3"],
  [220, 120, "severe"],
] as const)("validates %i/%i", (s, d, level) => {
  expect(validatePressure(s, d)?.systolicLevel ?? null).toBe(level);
});
it("uses the higher of both levels for confirmation", () => {
  expect(validatePressure(135, 100)?.confirm).toBe(true);
  expect(validatePressure(159, 99)?.confirm).toBe(false);
});
it("gates data, interrupts before writes, checks emergencies even while pending and resumes once", async () => {
  const store = open();
  const { send } = createSession(store);
  expect((await send("150/90")).text).toContain("/agree");
  await send("/agree");
  expect((await send("165/101")).pending).toBe(true);
  expect(store.recent()).toHaveLength(0);
  expect(await send("胸痛")).toMatchObject({
    pending: true,
    text: expect.stringContaining("120"),
  });
  expect((await send("没有胸痛")).text).toContain("确认一下");
  expect((await send("确认")).pending).toBe(true);
  await send("/reject");
  expect(store.recent()).toHaveLength(0);
  await send("165/101");
  const [a, b] = await Promise.all([send("/approve"), send("/approve")]);
  expect(a.text).toContain("已记录");
  expect(b.text).toContain("没有待确认");
  expect(store.recent()).toHaveLength(1);
});
it("expires an approval after 24 hours", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const store = open();
  store.consent();
  const { send } = createSession(store);
  await send("170/100");
  vi.setSystemTime(Date.now() + 86400001);
  expect((await send("/approve")).text).toContain("过期");
  expect(store.recent()).toHaveLength(0);
});
it("isolates users, persists records, deduplicates and invalidates approvals after deletion", async () => {
  const dir = mkdtempSync(join(tmpdir(), "haven-"));
  close.push(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "test.db");
  const store = open(file);
  const { send } = createSession(store);
  await send("/agree");
  await send("血压 123/81");
  await send("123/81");
  expect(open(file).recent()).toHaveLength(1);
  const other = open(file, "other");
  expect(other.consented()).toBe(false);
  other.consent();
  expect(other.recent()).toHaveLength(0);
  await send("200/110");
  const session = createSession(open(file));
  await session.send("/delete");
  await session.send("/reject");
  expect(store.recent()).toHaveLength(1);
  await session.send("/delete");
  await session.send("/approve");
  expect(store.consented()).toBe(false);
  expect(other.consented()).toBe(true);
  await session.send("/agree");
  expect((await send("/approve")).text).toContain("取消");
  expect(store.recent()).toHaveLength(0);
  const db = new DatabaseSync(file);
  close.push(() => db.close());
  expect(
    JSON.stringify(db.prepare("select event_summary from audit_logs").all()),
  ).not.toContain("123");
});
it("limits external calls, filters replies, permits trend lookup and rejects model writes", async () => {
  const model = vi
    .fn()
    .mockResolvedValueOnce({ tool: "reply", text: "建议您服用药物" })
    .mockResolvedValueOnce({ tool: "get_seven_day_trend" })
    .mockResolvedValueOnce({ tool: "delete_my_data" });
  const store = open();
  const { send } = createSession(store, model);
  await send("/ask hello");
  await send("/agree");
  await send("/ask 胸痛");
  await send("120/80");
  expect(model).not.toHaveBeenCalled();
  expect((await send("/ask 你好")).text).toContain("无法提供");
  expect(model).toHaveBeenCalledWith("你好");
  expect((await send("/ask 最近如何")).text).toContain("120.0/80.0");
  expect((await send("/ask test")).text).toContain("不可用");
  expect(store.recent()).toHaveLength(1);
});

it("sends only the explicit question through the DeepSeek adapter and parses JSON", async () => {
  const { deepseek } = await import("./model.ts");
  const request = vi.fn(async (_url: unknown, _init?: RequestInit) =>
    Response.json({
      id: "chat-test",
      object: "chat.completion",
      created: 1,
      model: "test",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: '{"tool":"get_seven_day_trend"}',
          },
        },
      ],
    }),
  );
  vi.stubGlobal("fetch", request);
  try {
    const store = open();
    const { send } = createSession(
      store,
      deepseek({
        apiKey: "offline-test",
        model: "test",
        file: ":memory:",
        owner: "test",
      }),
    );
    await send("/agree");
    await send("127/79");
    expect((await send("/ask 最近趋势如何")).text).toContain("127.0/79.0");
    expect(request).toHaveBeenCalledOnce();
    const [url, init] = request.mock.calls[0];
    expect(String(url)).toBe("https://api.deepseek.com/chat/completions");
    const payload = JSON.parse(String(init?.body));
    expect(payload.messages.at(-1).content).toBe("最近趋势如何");
    expect(init?.body).not.toContain("127/79");
  } finally {
    vi.unstubAllGlobals();
  }
});
