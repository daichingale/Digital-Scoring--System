/**
 * セキュアなファイルアップロード処理
 */

import { fileUploadSchema, sanitizeFileName } from './validation';
import { logAuditEvent, AuditEventType } from './audit';

/**
 * ファイルアップロードの検証と処理
 */
export async function validateAndProcessFile(
  file: File,
  userId: string
): Promise<{ success: boolean; error?: string; sanitizedName?: string }> {
  try {
    // 入力検証
    const validation = fileUploadSchema.safeParse({ file });
    if (!validation.success) {
      const errorMessage = validation.error.errors[0]?.message || 'ファイル検証に失敗しました';
      logAuditEvent(
        AuditEventType.FILE_UPLOAD,
        'file_upload',
        'validation_failed',
        { fileName: file.name, errors: validation.error.errors },
        false,
        errorMessage
      );
      return { success: false, error: errorMessage };
    }

    // ファイル名のサニタイゼーション
    const sanitizedName = sanitizeFileName(file.name);

    // マルウェアスキャン（簡易実装）
    // 本番環境では、より高度なウイルススキャンサービスを使用
    if (await isSuspiciousFile(file)) {
      logAuditEvent(
        AuditEventType.UNAUTHORIZED_ACCESS,
        'file_upload',
        'suspicious_file_detected',
        { fileName: sanitizedName, fileSize: file.size, fileType: file.type },
        false,
        '不審なファイルが検出されました'
      );
      return { success: false, error: 'セキュリティ上の理由により、このファイルはアップロードできません' };
    }

    logAuditEvent(
      AuditEventType.FILE_UPLOAD,
      'file_upload',
      'file_validated',
      { fileName: sanitizedName, fileSize: file.size, fileType: file.type, userId },
      true
    );

    return { success: true, sanitizedName };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'ファイル処理に失敗しました';
    logAuditEvent(
      AuditEventType.FILE_UPLOAD,
      'file_upload',
      'processing_error',
      { fileName: file.name },
      false,
      errorMessage
    );
    return { success: false, error: errorMessage };
  }
}

/**
 * 不審なファイルかどうかをチェック（簡易実装）
 */
async function isSuspiciousFile(file: File): Promise<boolean> {
  // ファイル拡張子のチェック
  const dangerousExtensions = ['.exe', '.bat', '.cmd', '.scr', '.vbs', '.js', '.jar'];
  const fileName = file.name.toLowerCase();
  
  for (const ext of dangerousExtensions) {
    if (fileName.endsWith(ext)) {
      return true;
    }
  }

  // ファイルサイズの異常な値
  if (file.size === 0 || file.size > 50 * 1024 * 1024) {
    return true;
  }

  // MIMEタイプの検証
  const validMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!validMimeTypes.includes(file.type)) {
    return true;
  }

  return false;
}

/**
 * ファイルのハッシュ値を計算（重複検出用）
 */
export async function calculateFileHash(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}


