import { z } from "zod";
export const chatRequest = z.strictObject({
  session: z.uuid(),
  text: z.string().trim().min(1).max(2000),
});
export const sessionReply = z.object({
  text: z.string(),
  pending: z.boolean(),
  failed: z.boolean(),
});
export type SessionReply = z.infer<typeof sessionReply>;
export const modelDecision = z.discriminatedUnion("tool", [
  z.object({ tool: z.literal("get_seven_day_trend") }),
  z.object({
    tool: z.literal("reply"),
    text: z.string().trim().min(1).max(800),
  }),
]);
