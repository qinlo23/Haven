export * from "./safety.ts";

const levels = [
  "normal",
  "high_normal",
  "grade_1",
  "grade_2",
  "grade_3",
  "severe",
] as const;
export function validatePressure(s: number, d: number) {
  if (
    !Number.isInteger(s) ||
    !Number.isInteger(d) ||
    s < 60 ||
    s > 300 ||
    d < 30 ||
    d > 200 ||
    s <= d
  )
    return null;
  const high = [120, 140, 160, 180, 220].filter((n) => s >= n).length;
  const low = [80, 90, 100, 110, 130].filter((n) => d >= n).length;
  const rank = Math.max(high, low);
  return {
    systolicLevel: levels[high],
    diastolicLevel: levels[low],
    abnormal: rank >= 2,
    confirm: rank >= 3,
    severe: rank === 5,
  };
}

export function trend(
  records: readonly {
    systolic: number;
    diastolic: number;
    measured_at: string;
  }[],
) {
  if (!records.length) return "近七天没有血压记录。";
  const rows = [...records].sort((a, b) =>
    a.measured_at.localeCompare(b.measured_at),
  );
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length;
  const s = rows.map((r) => r.systolic),
    d = rows.map((r) => r.diastolic);
  const mid = Math.floor(rows.length / 2);
  const diff = mid ? mean(s.slice(mid)) - mean(s.slice(0, mid)) : 0;
  const direction =
    rows.length < 3
      ? "记录不足，暂不判断趋势"
      : diff > 5
        ? "收缩压呈上升趋势"
        : diff < -5
          ? "收缩压呈下降趋势"
          : "收缩压趋势平稳";
  return (
    "近七天共" +
    rows.length +
    "条记录，平均血压 " +
    mean(s).toFixed(1) +
    "/" +
    mean(d).toFixed(1) +
    " mmHg。" +
    direction +
    "。"
  );
}
