import { it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "./index.ts";
it("validates local requests and streams only completed replies", async () => {
  const dir = mkdtempSync(join(tmpdir(), "haven-server-"));
  const old = process.env.HAVEN_TS_HOME;
  process.env.HAVEN_TS_HOME = dir;
  const app = createServer();
  try {
    const session = crypto.randomUUID();
    const post = (text: string, key = session) =>
      app.inject({
        method: "POST",
        url: "/api/chat",
        headers: { "x-haven": "1", accept: "text/event-stream" },
        payload: { session: key, text },
      });
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/chat",
          payload: { session, text: "hi" },
        })
      ).statusCode,
    ).toBe(403);
    expect((await post("")).statusCode).toBe(400);
    expect((await post("/agree")).body).toContain("已同意");
    const r = await post("190/100");
    expect(r.headers["content-type"]).toContain("text/event-stream");
    expect(r.body).toContain("event: thinking");
    expect(r.body).toContain('"pending":true');
    expect((await post("/approve", crypto.randomUUID())).body).toContain(
      "没有待确认",
    );
    expect((await post("/approve")).body).toContain("已记录");
  } finally {
    await app.close();
    if (old === undefined) delete process.env.HAVEN_TS_HOME;
    else process.env.HAVEN_TS_HOME = old;
    rmSync(dir, { recursive: true, force: true });
  }
});
