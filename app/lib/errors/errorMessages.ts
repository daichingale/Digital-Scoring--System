/**
 * ユーザーフレンドリーなエラーメッセージのマッピング
 */
export const ERROR_MESSAGES: Record<string, string> = {
  // OCR関連
  'OCR処理に失敗しました': '画像の文字認識に失敗しました。画像が鮮明か確認してください。',
  'OCR API呼び出しに失敗しました': '文字認識サービスに接続できませんでした。インターネット接続を確認してください。',
  '認証が必要です': 'ログインが必要です。ページを再読み込みしてください。',
  'リクエストが多すぎます': 'リクエストが多すぎます。しばらく待ってから再度お試しください。',
  
  // ファイル関連
  '無効なファイル形式です': 'サポートされていないファイル形式です。画像（JPEG、PNG、WebP、GIF）またはPDF、Word、Excelファイルをアップロードしてください。',
  'ファイルサイズが大きすぎます': 'ファイルサイズが10MBを超えています。ファイルを圧縮するか、より小さいファイルをアップロードしてください。',
  '画像ファイルが提供されていません': 'ファイルが選択されていません。ファイルを選択してから再度お試しください。',
  
  // ネットワーク関連
  'ネットワークエラー': 'インターネット接続を確認してください。',
  'タイムアウト': '処理に時間がかかりすぎました。再度お試しください。',
  
  // データ関連
  'データの保存に失敗しました': 'データの保存に失敗しました。ブラウザのストレージ容量を確認してください。',
  'データの読み込みに失敗しました': 'データの読み込みに失敗しました。ページを再読み込みしてください。',
  
  // 一般
  '不明なエラー': '予期しないエラーが発生しました。ページを再読み込みしてください。',
};

/**
 * エラーメッセージをユーザーフレンドリーな形式に変換
 */
export function getUserFriendlyErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message;
    
    // 既知のエラーメッセージを変換
    for (const [key, value] of Object.entries(ERROR_MESSAGES)) {
      if (message.includes(key)) {
        return value;
      }
    }
    
    // ネットワークエラーの検出
    if (message.includes('fetch') || message.includes('network')) {
      return ERROR_MESSAGES['ネットワークエラー'];
    }
    
    // タイムアウトエラーの検出
    if (message.includes('timeout') || message.includes('タイムアウト')) {
      return ERROR_MESSAGES['タイムアウト'];
    }
    
    return message;
  }
  
  if (typeof error === 'string') {
    return ERROR_MESSAGES[error] || error;
  }
  
  return ERROR_MESSAGES['不明なエラー'];
}

/**
 * エラーの詳細情報を取得（開発用）
 */
export function getErrorDetails(error: unknown): {
  message: string;
  stack?: string;
  name?: string;
} {
  if (error instanceof Error) {
    return {
      message: error.message,
      stack: error.stack,
      name: error.name,
    };
  }
  
  return {
    message: String(error),
  };
}


