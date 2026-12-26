import { sessionReply } from "@haven/shared";
let session = crypto.randomUUID();

export async function send(text: string, signal: AbortSignal) {
  const response = await fetch("/api/chat", {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      "X-Haven": "1",
    },
    body: JSON.stringify({ text, session }),
  });
  if (!response.ok || !response.body) throw Error("Chat unavailable");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw Error("Incomplete stream");
      buffer += value;
      const frames = buffer.split("\n\n");
      buffer = frames.pop()!;
      for (const frame of frames) {
        if (!frame.startsWith("event: reply\n")) continue;
        const result = sessionReply.parse(
          JSON.parse(frame.split("\ndata: ")[1]),
        );
        if (result.failed) session = crypto.randomUUID();
        return result;
      }
    }
  } finally {
    await reader.cancel();
  }
}
