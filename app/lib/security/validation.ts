/**
 * 入力検証とサニタイゼーション
 * Zodスキーマを使用
 */

import { z } from 'zod';

/**
 * ファイルアップロード検証スキーマ
 */
export const fileUploadSchema = z.object({
  file: z
    .instanceof(File)
    .refine((file) => file.size <= 10 * 1024 * 1024, {
      message: 'ファイルサイズは10MB以下である必要があります',
    })
    .refine(
      (file) => ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type),
      {
        message: 'JPEG、PNG、WebP、GIF形式のみサポートしています',
      }
    ),
});

/**
 * スコア入力検証スキーマ
 */
export const scoreSchema = z.object({
  score: z.number().min(0).max(100),
  notes: z.string().max(1000).optional(),
  studentId: z.string().min(1).max(100),
  studentName: z.string().min(1).max(100).optional(),
});

/**
 * OCR結果検証スキーマ
 */
export const ocrResultSchema = z.object({
  text: z.string(),
  confidence: z.number().min(0).max(1),
});

/**
 * ユーザー入力のサニタイゼーション
 */
export function sanitizeInput(input: string): string {
  // HTMLタグをエスケープ
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * ファイル名のサニタイゼーション
 */
export function sanitizeFileName(fileName: string): string {
  // 危険な文字を削除
  return fileName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.\./g, '_')
    .substring(0, 255); // ファイル名の長さ制限
}

/**
 * ファイルタイプの検証
 */
export function validateFileType(file: File, allowedTypes: string[]): boolean {
  return allowedTypes.includes(file.type);
}

/**
 * ファイルサイズの検証
 */
export function validateFileSize(file: File, maxSizeMB: number): boolean {
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  return file.size <= maxSizeBytes;
}


