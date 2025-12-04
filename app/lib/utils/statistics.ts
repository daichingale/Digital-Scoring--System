/**
 * 統計計算ユーティリティ
 */

/**
 * 平均点を計算
 */
export function calculateAverage(scores: number[]): number {
  if (scores.length === 0) return 0;
  const sum = scores.reduce((acc, score) => acc + score, 0);
  return sum / scores.length;
}

/**
 * 標準偏差を計算
 */
export function calculateStandardDeviation(scores: number[]): number {
  if (scores.length === 0) return 0;
  const avg = calculateAverage(scores);
  const variance = scores.reduce((acc, score) => acc + Math.pow(score - avg, 2), 0) / scores.length;
  return Math.sqrt(variance);
}

/**
 * 偏差値を計算
 * @param score 個人の点数
 * @param average 平均点
 * @param standardDeviation 標準偏差
 */
export function calculateDeviationValue(score: number, average: number, standardDeviation: number): number {
  if (standardDeviation === 0) return 50; // 標準偏差が0の場合は偏差値50とする
  return 50 + 10 * (score - average) / standardDeviation;
}

/**
 * 偏差値を配列で計算
 */
export function calculateDeviationValues(scores: number[]): number[] {
  if (scores.length === 0) return [];
  const average = calculateAverage(scores);
  const standardDeviation = calculateStandardDeviation(scores);
  return scores.map(score => calculateDeviationValue(score, average, standardDeviation));
}


