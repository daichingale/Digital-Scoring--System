/**
 * OCR結果のキャッシュ管理
 * IndexedDBを使用してブラウザに保存
 */

export interface OCRCacheEntry {
  imageHash: string;
  text: string;
  confidence: number;
  annotations?: any[];
  createdAt: number; // タイムスタンプ（ミリ秒）
  expiresAt: number; // 有効期限（タイムスタンプ、ミリ秒）
}

const DB_NAME = 'ocr-cache-db';
const STORE_NAME = 'ocr-cache';
const DB_VERSION = 1;

// デフォルトの有効期限（30日）
const DEFAULT_EXPIRY_DAYS = 30;

/**
 * IndexedDBを開く
 */
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'imageHash' });
        store.createIndex('expiresAt', 'expiresAt', { unique: false });
      }
    };
  });
}

/**
 * 画像ファイルのハッシュを計算
 * ファイル名、サイズ、最終更新日時を使用
 */
export async function calculateImageHash(file: File): Promise<string> {
  // ファイルの基本情報からハッシュを生成
  const hashData = `${file.name}-${file.size}-${file.lastModified}`;
  
  // 簡易的なハッシュ関数（実際のプロダクションではcrypto.subtleを使用）
  let hash = 0;
  for (let i = 0; i < hashData.length; i++) {
    const char = hashData.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // 32bit整数に変換
  }
  
  return `ocr-${Math.abs(hash).toString(36)}`;
}

/**
 * OCR結果をキャッシュに保存
 */
export async function saveOCRCache(
  imageHash: string,
  text: string,
  confidence: number,
  annotations?: any[],
  expiryDays: number = DEFAULT_EXPIRY_DAYS
): Promise<void> {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    const now = Date.now();
    const entry: OCRCacheEntry = {
      imageHash,
      text,
      confidence,
      annotations,
      createdAt: now,
      expiresAt: now + (expiryDays * 24 * 60 * 60 * 1000),
    };

    await new Promise<void>((resolve, reject) => {
      const request = store.put(entry);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    db.close();
  } catch (error) {
    console.error('Failed to save OCR cache:', error);
    // エラーが発生しても処理は続行
  }
}

/**
 * OCR結果をキャッシュから取得
 */
export async function getOCRCache(imageHash: string): Promise<OCRCacheEntry | null> {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    const entry = await new Promise<OCRCacheEntry | null>((resolve, reject) => {
      const request = store.get(imageHash);
      request.onsuccess = () => {
        const result = request.result as OCRCacheEntry | undefined;
        if (!result) {
          resolve(null);
          return;
        }

        // 有効期限をチェック
        if (result.expiresAt < Date.now()) {
          // 期限切れの場合は削除
          const deleteRequest = store.delete(imageHash);
          deleteRequest.onsuccess = () => resolve(null);
          deleteRequest.onerror = () => reject(deleteRequest.error);
          return;
        }

        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });

    db.close();
    return entry;
  } catch (error) {
    console.error('Failed to get OCR cache:', error);
    return null;
  }
}

/**
 * キャッシュエントリを削除
 */
export async function deleteOCRCache(imageHash: string): Promise<void> {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    await new Promise<void>((resolve, reject) => {
      const request = store.delete(imageHash);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    db.close();
  } catch (error) {
    console.error('Failed to delete OCR cache:', error);
    throw error;
  }
}

/**
 * すべてのキャッシュエントリを取得
 */
export async function getAllOCRCache(): Promise<OCRCacheEntry[]> {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    const entries = await new Promise<OCRCacheEntry[]>((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => {
        try {
          const results = request.result;
          
          // 結果が配列でない場合や、各エントリが正しい形式でない場合を処理
          if (!Array.isArray(results)) {
            console.warn('getAllOCRCache: result is not an array', results);
            resolve([]);
            return;
          }
          
          // 期限切れのエントリをフィルタし、各エントリの形式を検証
          const now = Date.now();
          const validEntries: OCRCacheEntry[] = [];
          
          for (const entry of results) {
            try {
              // エントリが有効なオブジェクトであることを確認
              if (
                entry !== null &&
                entry !== undefined &&
                typeof entry === 'object' &&
                !Array.isArray(entry) &&
                'imageHash' in entry &&
                'text' in entry &&
                'confidence' in entry &&
                'createdAt' in entry &&
                'expiresAt' in entry &&
                typeof entry.imageHash === 'string' &&
                typeof entry.text === 'string' &&
                typeof entry.confidence === 'number' &&
                typeof entry.createdAt === 'number' &&
                typeof entry.expiresAt === 'number' &&
                entry.expiresAt >= now
              ) {
                // 新しいオブジェクトを作成して、確実にOCRCacheEntry型にする
                const validEntry: OCRCacheEntry = {
                  imageHash: String(entry.imageHash),
                  text: String(entry.text),
                  confidence: Number(entry.confidence),
                  annotations: 'annotations' in entry && Array.isArray(entry.annotations) ? entry.annotations : undefined,
                  createdAt: Number(entry.createdAt),
                  expiresAt: Number(entry.expiresAt),
                };
                validEntries.push(validEntry);
              } else {
                console.warn('Invalid cache entry found:', entry);
              }
            } catch (entryError) {
              console.warn('Error processing cache entry:', entryError, entry);
            }
          }
          
          // 最終的な検証: 配列であることを保証
          resolve(Array.isArray(validEntries) ? validEntries : []);
        } catch (error) {
          console.error('Error processing cache results:', error);
          resolve([]);
        }
      };
      request.onerror = () => {
        console.error('IndexedDB getAll error:', request.error);
        reject(request.error);
      };
    });

    db.close();
    // 最終的な検証: 配列であることを保証
    const finalResult = Array.isArray(entries) ? entries : [];
    console.log('getAllOCRCache returning:', finalResult.length, 'entries');
    return finalResult;
  } catch (error) {
    console.error('Failed to get all OCR cache:', error);
    return [];
  }
}

/**
 * 期限切れのキャッシュを削除
 */
export async function clearExpiredCache(): Promise<number> {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('expiresAt');

    const now = Date.now();
    let deletedCount = 0;

    const entries = await new Promise<OCRCacheEntry[]>((resolve, reject) => {
      const request = index.getAll(IDBKeyRange.upperBound(now));
      request.onsuccess = () => resolve(request.result as OCRCacheEntry[]);
      request.onerror = () => reject(request.error);
    });

    for (const entry of entries) {
      await new Promise<void>((resolve, reject) => {
        const request = store.delete(entry.imageHash);
        request.onsuccess = () => {
          deletedCount++;
          resolve();
        };
        request.onerror = () => reject(request.error);
      });
    }

    db.close();
    return deletedCount;
  } catch (error) {
    console.error('Failed to clear expired cache:', error);
    return 0;
  }
}

/**
 * すべてのキャッシュを削除
 */
export async function clearAllOCRCache(): Promise<void> {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    await new Promise<void>((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    db.close();
  } catch (error) {
    console.error('Failed to clear all OCR cache:', error);
    throw error;
  }
}

/**
 * キャッシュの統計情報を取得
 */
export async function getOCRCacheStats(): Promise<{
  total: number;
  expired: number;
  valid: number;
  totalSize: number; // 概算サイズ（バイト）
}> {
  try {
    const db = await openDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    const allEntries = await new Promise<OCRCacheEntry[]>((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result as OCRCacheEntry[]);
      request.onerror = () => reject(request.error);
    });

    db.close();

    const now = Date.now();
    const valid = allEntries.filter((e) => e.expiresAt >= now);
    const expired = allEntries.length - valid.length;
    
    // 概算サイズを計算（JSON文字列の長さ）
    const totalSize = allEntries.reduce((size, entry) => {
      return size + JSON.stringify(entry).length;
    }, 0);

    return {
      total: allEntries.length,
      expired,
      valid,
      totalSize,
    };
  } catch (error) {
    console.error('Failed to get OCR cache stats:', error);
    return { total: 0, expired: 0, valid: 0, totalSize: 0 };
  }
}

