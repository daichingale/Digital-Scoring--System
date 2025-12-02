/**
 * 監査ログ機能
 * セキュリティイベントとアクセスログを記録
 */

export enum AuditEventType {
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  FILE_UPLOAD = 'FILE_UPLOAD',
  FILE_DELETE = 'FILE_DELETE',
  OCR_EXECUTION = 'OCR_EXECUTION',
  SCORE_UPDATE = 'SCORE_UPDATE',
  DATA_EXPORT = 'DATA_EXPORT',
  DATA_ACCESS = 'DATA_ACCESS',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS',
  SETTINGS_CHANGE = 'SETTINGS_CHANGE',
}

export interface AuditLog {
  id: string;
  userId: string | null;
  eventType: AuditEventType;
  resource: string;
  action: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
  success: boolean;
  errorMessage?: string;
}

/**
 * 監査ログを記録（クライアントサイド）
 */
export function logAuditEvent(
  eventType: AuditEventType,
  resource: string,
  action: string,
  details?: Record<string, unknown>,
  success: boolean = true,
  errorMessage?: string
): void {
  const log: AuditLog = {
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    userId: null, // 認証実装後に更新
    eventType,
    resource,
    action,
    details,
    timestamp: new Date(),
    success,
    errorMessage,
  };

  // コンソールに出力（開発環境）
  if (process.env.NODE_ENV === 'development') {
    console.log('[AUDIT LOG]', log);
  }

  // IndexedDBに保存（後で実装）
  // サーバーサイドにも送信（本番環境）
  if (typeof window !== 'undefined') {
    // クライアントサイドでの処理
    storeAuditLog(log);
  }
}

/**
 * 監査ログをIndexedDBに保存
 */
async function storeAuditLog(log: AuditLog): Promise<void> {
  try {
    // IndexedDBへの保存実装
    // 簡易実装: LocalStorageに保存（本番環境ではIndexedDBまたはサーバーに送信）
    const logs = JSON.parse(localStorage.getItem('audit_logs') || '[]');
    logs.push(log);
    
    // 最新1000件のみ保持
    const recentLogs = logs.slice(-1000);
    localStorage.setItem('audit_logs', JSON.stringify(recentLogs));
  } catch (error) {
    console.error('Failed to store audit log:', error);
  }
}

/**
 * 監査ログを取得
 */
export async function getAuditLogs(
  limit: number = 100,
  eventType?: AuditEventType
): Promise<AuditLog[]> {
  try {
    const logs: AuditLog[] = JSON.parse(
      localStorage.getItem('audit_logs') || '[]'
    );
    
    let filteredLogs = logs;
    if (eventType) {
      filteredLogs = logs.filter((log) => log.eventType === eventType);
    }
    
    return filteredLogs
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  } catch (error) {
    console.error('Failed to get audit logs:', error);
    return [];
  }
}

/**
 * サーバーサイド監査ログ（API Route用）
 */
export async function logServerAuditEvent(
  eventType: AuditEventType,
  userId: string | null,
  resource: string,
  action: string,
  ipAddress?: string,
  userAgent?: string,
  details?: Record<string, unknown>,
  success: boolean = true,
  errorMessage?: string
): Promise<void> {
  const log: AuditLog = {
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    userId,
    eventType,
    resource,
    action,
    details,
    ipAddress,
    userAgent,
    timestamp: new Date(),
    success,
    errorMessage,
  };

  // 本番環境ではデータベースに保存
  console.log('[SERVER AUDIT LOG]', log);
  
  // TODO: データベースへの保存実装
}


