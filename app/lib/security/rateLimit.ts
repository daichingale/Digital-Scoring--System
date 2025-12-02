/**
 * レート制限機能
 * API呼び出しの頻度を制限してDoS攻撃を防止
 */

import { RateLimiterMemory } from 'rate-limiter-flexible';

// OCR API用のレート制限（1分間に10リクエスト）
export const ocrRateLimiter = new RateLimiterMemory({
  points: 10, // リクエスト数
  duration: 60, // 期間（秒）
});

// ファイルアップロード用のレート制限（1分間に5リクエスト）
export const uploadRateLimiter = new RateLimiterMemory({
  points: 5,
  duration: 60,
});

// ログイン試行用のレート制限（15分間に5回）
export const loginRateLimiter = new RateLimiterMemory({
  points: 5,
  duration: 900, // 15分
  blockDuration: 900, // ブロック期間
});

/**
 * レート制限をチェック
 */
export async function checkRateLimit(
  limiter: RateLimiterMemory,
  key: string
): Promise<{ allowed: boolean; remainingPoints?: number; msBeforeNext?: number }> {
  try {
    await limiter.consume(key);
    return { allowed: true };
  } catch (rejRes: any) {
    return {
      allowed: false,
      remainingPoints: rejRes.remainingPoints,
      msBeforeNext: rejRes.msBeforeNext,
    };
  }
}

/**
 * IPアドレスを取得（サーバーサイド）
 * NextRequest、Request、IncomingMessageのいずれにも対応
 */
export function getClientIP(request: any): string {
  let forwarded: string | null = null;
  let realIP: string | null = null;
  
  // NextRequest (Next.js App Router)
  if (request && typeof request.headers?.get === 'function') {
    forwarded = request.headers.get('x-forwarded-for');
    realIP = request.headers.get('x-real-ip');
  }
  // IncomingMessage (NextAuth.js)
  else if (request && request.headers) {
    forwarded = request.headers['x-forwarded-for'] || null;
    realIP = request.headers['x-real-ip'] || null;
    if (forwarded && typeof forwarded === 'string') {
      forwarded = forwarded;
    } else if (Array.isArray(forwarded)) {
      forwarded = forwarded[0] || null;
    }
    if (realIP && typeof realIP === 'string') {
      realIP = realIP;
    } else if (Array.isArray(realIP)) {
      realIP = realIP[0] || null;
    }
  }
  
  if (forwarded) {
    return typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : String(forwarded).split(',')[0].trim();
  }
  
  if (realIP) {
    return typeof realIP === 'string' ? realIP : String(realIP);
  }
  
  return 'unknown';
}

