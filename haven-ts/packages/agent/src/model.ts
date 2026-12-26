import { ChatOpenAI } from "@langchain/openai";
import type { Settings } from "@haven/config";

export type Model = (text: string) => Promise<unknown>;
export function deepseek(config: Settings): Model | undefined {
  if (!config.apiKey) return;
  const client = new ChatOpenAI({
    model: config.model,
    apiKey: config.apiKey,
    configuration: { baseURL: "https://api.deepseek.com" },
    maxRetries: 0,
    timeout: 30000,
    modelKwargs: { response_format: { type: "json_object" } },
  });
  return async (text) => {
    const result = await client.invoke([
      [
        "system",
        '你是健健，简短陪伴用户。只输出 JSON。查询七天血压趋势时返回 {"tool":"get_seven_day_trend"}，其他返回 {"tool":"reply","text":"简短回复"}。禁止诊断、判断健康风险或提供用药建议。无法写入、删除数据，不声称已操作。记录血压请提示输入“血压 120/80”格式。',
      ],
      ["human", text],
    ]);
    return JSON.parse(result.text);
  };
}
