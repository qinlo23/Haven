import type { Motion, Expression, State } from "../live2d/driver";
type Reaction = [State, Expression, Motion, string];
export const taps: Reaction[] = [
  ["HAPPY", "smile", "wave", "嗨～我在这里呀！"],
  ["SHY", "shy", "shy", "嘿嘿，有点不好意思啦～"],
  ["SURPRISED", "surprised", "surprised", "咦？是你在戳我吗？"],
  ["HAPPY", "happy", "happy_jump", "耶！一起去看海吧～"],
];
export function reply(text: string): Reaction {
  if (/不开心|难过|累|烦|伤心/.test(text))
    return ["SAD", "sad", "nod", "辛苦啦，靠过来一点，我陪你听会儿海浪吧。"];
  if (/喜欢|可爱|爱你/.test(text)) return taps[1]!;
  if (/开心|高兴|太好/.test(text)) return taps[3]!;
  if (/你好|嗨|hello/i.test(text)) return taps[0]!;
  if (/再见|晚安/.test(text))
    return ["HAPPY", "smile", "wave", "下次见呀，我会在这片海等你～"];
  if (/孤单|孤独/.test(text))
    return ["IDLE", "smile", "shake_head", "你还有我呀，我在听呢。"];
  return ["IDLE", "smile", "tilt_head", "嗯嗯，我在听～愿意再多说一点吗？"];
}
