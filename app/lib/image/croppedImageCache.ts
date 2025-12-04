/**
 * 切り出し画像のキャッシュ機能
 * IndexedDBを使用して切り出し画像をキャッシュ
 */

interface CroppedImageCacheKey {
  templateImageId: string;
  studentImageId: string;
  questionNumber: number;
  majorNumber?: number;
  layoutOffset?: { x: number; y: number };
}

interface CroppedImageCache {
  templateImage: string; // base64
  studentImage: string; // base64
  timestamp: number;
}

const CROPPED_IMAGE_DB_NAME = 'cropped-image-cache';
const CROPPED_IMAGE_STORE_NAME = 'cropped-images';
const CACHE_EXPIRY_DAYS = 7; // キャッシュの有効期限（日数）

async function openCroppedImageDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(CROPPED_IMAGE_DB_NAME, 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(CROPPED_IMAGE_STORE_NAME)) {
        db.createObjectStore(CROPPED_IMAGE_STORE_NAME);
      }
    };
  });
}

/**
 * キャッシュキーを生成
 */
function generateCacheKey(key: CroppedImageCacheKey): string {
  const offsetStr = key.layoutOffset 
    ? `${key.layoutOffset.x},${key.layoutOffset.y}` 
    : '0,0';
  const majorStr = key.majorNumber !== undefined ? `-${key.majorNumber}` : '';
  return `${key.templateImageId}-${key.studentImageId}-${key.questionNumber}${majorStr}-${offsetStr}`;
}

/**
 * キャッシュされた切り出し画像を取得
 */
export async function getCachedCroppedImage(
  key: CroppedImageCacheKey
): Promise<CroppedImageCache | null> {
  try {
    const db = await openCroppedImageDB();
    const transaction = db.transaction([CROPPED_IMAGE_STORE_NAME], 'readonly');
    const store = transaction.objectStore(CROPPED_IMAGE_STORE_NAME);
    
    const cacheKey = generateCacheKey(key);
    
    return new Promise((resolve, reject) => {
      const request = store.get(cacheKey);
      request.onsuccess = () => {
        const result = request.result as CroppedImageCache | undefined;
        if (!result) {
          resolve(null);
          return;
        }

        // キャッシュの有効期限をチェック
        const expiryTime = result.timestamp + (CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
        if (Date.now() > expiryTime) {
          // 期限切れのキャッシュを削除
          store.delete(cacheKey);
          resolve(null);
          return;
        }

        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('Failed to get cached cropped image:', error);
    return null;
  }
}

/**
 * 切り出し画像をキャッシュに保存
 */
export async function cacheCroppedImage(
  key: CroppedImageCacheKey,
  templateImage: string,
  studentImage: string
): Promise<void> {
  try {
    const db = await openCroppedImageDB();
    const transaction = db.transaction([CROPPED_IMAGE_STORE_NAME], 'readwrite');
    const store = transaction.objectStore(CROPPED_IMAGE_STORE_NAME);
    
    const cacheKey = generateCacheKey(key);
    const cache: CroppedImageCache = {
      templateImage,
      studentImage,
      timestamp: Date.now(),
    };
    
    store.put(cache, cacheKey);
  } catch (error) {
    console.error('Failed to cache cropped image:', error);
  }
}

/**
 * 古いキャッシュをクリーンアップ
 */
export async function cleanupExpiredCroppedImageCache(): Promise<void> {
  try {
    const db = await openCroppedImageDB();
    const transaction = db.transaction([CROPPED_IMAGE_STORE_NAME], 'readwrite');
    const store = transaction.objectStore(CROPPED_IMAGE_STORE_NAME);
    
    const expiryTime = Date.now() - (CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
    
    return new Promise((resolve, reject) => {
      const request = store.openCursor();
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          const cache = cursor.value as CroppedImageCache;
          if (cache.timestamp < expiryTime) {
            cursor.delete();
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('Failed to cleanup expired cropped image cache:', error);
  }
}

/**
 * すべてのキャッシュをクリア
 */
export async function clearCroppedImageCache(): Promise<void> {
  try {
    const db = await openCroppedImageDB();
    const transaction = db.transaction([CROPPED_IMAGE_STORE_NAME], 'readwrite');
    const store = transaction.objectStore(CROPPED_IMAGE_STORE_NAME);
    
    return new Promise((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('Failed to clear cropped image cache:', error);
  }
}


