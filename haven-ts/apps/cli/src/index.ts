import { createInterface } from "node:readline";
import { createRuntime } from "@haven/agent";
const runtime = createRuntime();
const session = runtime.session();
const input = createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "> ",
});
try {
  console.log("Haven · /help 查看命令，/exit 退出");
  input.prompt();
  for await (const line of input) {
    if (line.trim() === "/exit") break;
    const reply = await session.send(line);
    console.log(reply.text);
    if (reply.failed) break;
    input.prompt();
  }
} finally {
  input.close();
  runtime.close();
}
