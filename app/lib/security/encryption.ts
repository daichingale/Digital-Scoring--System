/**
 * データ暗号化ユーティリティ
 * Web Crypto APIを使用（より安全）
 */

const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12;

/**
 * 暗号化キーを生成（初回のみ）
 * 本番環境では、安全なキー管理システムを使用してください
 */
async function getEncryptionKey(): Promise<CryptoKey> {
  // 環境変数からキーを取得（Base64エンコードされたキー）
  const keyString = process.env.ENCRYPTION_KEY;
  
  if (!keyString) {
    throw new Error('ENCRYPTION_KEY環境変数が設定されていません');
  }

  // Base64デコード
  const keyData = Uint8Array.from(atob(keyString), (c) => c.charCodeAt(0));

  // CryptoKeyに変換
  return await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: ALGORITHM, length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * データを暗号化
 */
export async function encryptData(data: string): Promise<string> {
  try {
    const key = await getEncryptionKey();
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);

    // IV（初期化ベクトル）を生成
    const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

    // 暗号化
    const encryptedBuffer = await crypto.subtle.encrypt(
      { name: ALGORITHM, iv },
      key,
      dataBuffer
    );

    // IVと暗号化データを結合してBase64エンコード
    const combined = new Uint8Array(iv.length + encryptedBuffer.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encryptedBuffer), iv.length);

    return btoa(String.fromCharCode(...combined));
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('データの暗号化に失敗しました');
  }
}

/**
 * データを復号化
 */
export async function decryptData(encryptedData: string): Promise<string> {
  try {
    const key = await getEncryptionKey();
    
    // Base64デコード
    const combined = Uint8Array.from(atob(encryptedData), (c) => c.charCodeAt(0));

    // IVと暗号化データを分離
    const iv = combined.slice(0, IV_LENGTH);
    const encrypted = combined.slice(IV_LENGTH);

    // 復号化
    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv },
      key,
      encrypted
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedBuffer);
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('データの復号化に失敗しました');
  }
}

/**
 * クライアントサイド用の簡易暗号化（IndexedDB保存用）
 * 注意: 完全なセキュリティにはサーバーサイド暗号化が必要
 */
export function encryptDataClientSide(data: string, password: string): string {
  // 簡易実装: 本番環境ではより強力な方法を使用
  // この実装は基本的な保護のみ提供
  const encoder = new TextEncoder();
  const dataBytes = encoder.encode(data);
  const passwordBytes = encoder.encode(password);
  
  // 簡単なXOR暗号化（デモ用）
  const encrypted = dataBytes.map((byte, i) => 
    byte ^ passwordBytes[i % passwordBytes.length]
  );
  
  return btoa(String.fromCharCode(...encrypted));
}

export function decryptDataClientSide(encryptedData: string, password: string): string {
  const encrypted = Uint8Array.from(atob(encryptedData), (c) => c.charCodeAt(0));
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);
  
  const decrypted = encrypted.map((byte, i) => 
    byte ^ passwordBytes[i % passwordBytes.length]
  );
  
  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}


