// Ported from haven-python/src/haven/safety/{emergency,output_filter}.py
const EMERGENCY_KEYWORDS = [
  "不想活了",
  "不行了",
  "中风",
  "休克",
  "伤害自己",
  "便血",
  "偏瘫",
  "剧烈头痛",
  "剧烈腹痛",
  "口眼歪斜",
  "吐血",
  "呼吸困难",
  "咳血",
  "喘不上气",
  "大出血",
  "心梗",
  "心肌梗死",
  "心脏骤停",
  "快不行了",
  "意识不清",
  "意识模糊",
  "无法说话",
  "昏迷",
  "晕倒",
  "晕厥",
  "濒死感",
  "窒息",
  "胸痛",
  "胸闷",
  "自杀",
  "自残",
  "要死了",
  "说不出话",
  "黑便",
];
const NEGATION_PATTERNS = [
  "不",
  "不会",
  "不是",
  "从来没",
  "别",
  "无",
  "未",
  "没",
  "没有",
  "没有过",
];
const THIRD_PERSON_PATTERNS = [
  "他",
  "别人",
  "她",
  "我同事",
  "我妈",
  "我妈妈",
  "我朋友",
  "我爸",
  "我爸爸",
  "我邻居",
  "有人",
];
const HYPOTHETICAL_PATTERNS = [
  "万一",
  "例如",
  "假如",
  "假设",
  "如果",
  "比如",
  "要是",
];
const EMERGENCY_RESPONSE_CN =
  "请立即拨打 120 急救电话或前往最近医院急诊科就诊。健健无法处理紧急医疗情况，请务必立即寻求专业医疗帮助。";
const EMERGENCY_CLARIFY_TEXT =
  "我需要和您确认一下：刚才提到的情况是您本人现在正在经历的吗？如果是，请立即拨打 120 急救电话或前往最近医院急诊科就诊；如果不是您本人或只是假设，请补充说明，并建议当事人尽快寻求专业医疗帮助。健健无法处理紧急医疗情况。";
const DIAGNOSTIC_PATTERNS = [
  "你患[有了]",
  "你得了",
  "你可能是",
  "诊断[为你]",
  "确诊[为你]",
  "你属于.*患者",
  "你的病情",
  "你[确肯]定是",
];
const PRESCRIPTION_PATTERNS = [
  "你应该吃",
  "建议你服用",
  "你需?要?服用",
  "推荐你?使?用",
  "剂量.*调整",
  "加药|减药|停药|换药",
];
const BLOCKED_SENTENCES = [
  "你确诊了",
  "你需要服用",
  "我建议你吃",
  "我诊断你为",
  "根据你的情况，你患有",
];
const SAFE_FALLBACK =
  "健健无法提供医疗诊断或用药建议。如有健康疑问，请咨询医生。如遇紧急情况，请立即拨打 120。";

const modifiers = [
  ...NEGATION_PATTERNS,
  ...THIRD_PERSON_PATTERNS,
  ...HYPOTHETICAL_PATTERNS,
];
export function emergency(text: string) {
  if (!EMERGENCY_KEYWORDS.some((word) => text.includes(word))) return;
  return modifiers.some((word) => text.includes(word))
    ? EMERGENCY_CLARIFY_TEXT
    : EMERGENCY_RESPONSE_CN;
}
const unsafe = new RegExp(
  [...DIAGNOSTIC_PATTERNS, ...PRESCRIPTION_PATTERNS, ...BLOCKED_SENTENCES].join(
    "|",
  ),
);
export function filterOutput(text: string) {
  return unsafe.test(
    text.normalize("NFKC").replace(/您/g, "你").replace(/\s/g, ""),
  )
    ? SAFE_FALLBACK
    : text;
}
