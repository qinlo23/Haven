import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { mkdirSync, openSync, closeSync } from "node:fs";
export function settings() {
  const home = resolve(
    process.env.HAVEN_TS_HOME || join(homedir(), ".haven-ts"),
  );
  const owner = (process.env.HAVEN_OWNER_ID ?? "owner").trim();
  if (!owner || owner.length > 64) throw Error("HAVEN_OWNER_ID 无效");
  const dir = join(home, "data");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, "haven.db");
  closeSync(openSync(file, "a", 0o600));
  return {
    file,
    owner,
    apiKey: process.env.DEEPSEEK_API_KEY,
    model: process.env.HAVEN_MODEL || "deepseek-v4-flash",
  };
}
export type Settings = ReturnType<typeof settings>;
