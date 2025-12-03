/**
 * 通知タイプ
 */
export type NotificationType = 'success' | 'error' | 'info' | 'warning';

/**
 * 通知オプション
 */
export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  silent?: boolean;
}

/**
 * ブラウザ通知の許可状態を確認
 */
export function checkNotificationPermission(): NotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  return Notification.permission;
}

/**
 * ブラウザ通知の許可をリクエスト
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission === 'denied') {
    return false;
  }

  const permission = await Notification.requestPermission();
  return permission === 'granted';
}

/**
 * ブラウザ通知を表示
 */
export function showNotification(options: NotificationOptions): Notification | null {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return null;
  }

  if (Notification.permission !== 'granted') {
    return null;
  }

  try {
    const notification = new Notification(options.title, {
      body: options.body,
      icon: options.icon || '/icon-192x192.png',
      badge: options.badge || '/icon-192x192.png',
      tag: options.tag,
      requireInteraction: options.requireInteraction || false,
      silent: options.silent || false,
    });

    // 5秒後に自動的に閉じる
    setTimeout(() => {
      notification.close();
    }, 5000);

    return notification;
  } catch (error) {
    console.error('Notification error:', error);
    return null;
  }
}

/**
 * 採点完了通知
 */
export function notifyScoringComplete(imageCount: number, totalScore: number, totalPoints: number): void {
  showNotification({
    title: '採点完了',
    body: `${imageCount}件の採点が完了しました。平均: ${totalScore}/${totalPoints}点`,
    tag: 'scoring-complete',
  });
}

/**
 * エラー通知
 */
export function notifyError(message: string, details?: string): void {
  showNotification({
    title: 'エラーが発生しました',
    body: details ? `${message}\n${details}` : message,
    tag: 'error',
    requireInteraction: true,
  });
}

/**
 * OCR処理完了通知
 */
export function notifyOCRComplete(imageName: string): void {
  showNotification({
    title: 'OCR処理完了',
    body: `${imageName}の文字認識が完了しました`,
    tag: 'ocr-complete',
  });
}

/**
 * バッチ処理完了通知
 */
export function notifyBatchComplete(successCount: number, errorCount: number): void {
  showNotification({
    title: '一括処理完了',
    body: `成功: ${successCount}件, 失敗: ${errorCount}件`,
    tag: 'batch-complete',
  });
}


