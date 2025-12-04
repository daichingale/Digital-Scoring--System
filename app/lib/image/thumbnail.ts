/**
 * 画像のサムネイル生成機能
 */

/**
 * 画像ファイルからサムネイルを生成
 * @param file 画像ファイル
 * @param maxWidth 最大幅（デフォルト: 200）
 * @param maxHeight 最大高さ（デフォルト: 200）
 * @param quality 品質（0-1、デフォルト: 0.8）
 * @returns サムネイルのBlob URL
 */
export async function generateThumbnail(
  file: File,
  maxWidth: number = 200,
  maxHeight: number = 200,
  quality: number = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = document.createElement('img');
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      // アスペクト比を維持しながらリサイズ
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = (width * maxHeight) / height;
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      canvas.width = width;
      canvas.height = height;

      // 画像を描画
      ctx.drawImage(img, 0, 0, width, height);

      // Blobに変換
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const thumbnailUrl = URL.createObjectURL(blob);
            resolve(thumbnailUrl);
          } else {
            reject(new Error('Failed to create thumbnail blob'));
          }
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

/**
 * 画像ファイルのサムネイルをIndexedDBにキャッシュ
 */
const THUMBNAIL_DB_NAME = 'thumbnail-cache';
const THUMBNAIL_STORE_NAME = 'thumbnails';

async function openThumbnailDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(THUMBNAIL_DB_NAME, 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(THUMBNAIL_STORE_NAME)) {
        db.createObjectStore(THUMBNAIL_STORE_NAME);
      }
    };
  });
}

/**
 * サムネイルをキャッシュから取得
 */
export async function getCachedThumbnail(file: File): Promise<string | null> {
  try {
    const db = await openThumbnailDB();
    const transaction = db.transaction([THUMBNAIL_STORE_NAME], 'readonly');
    const store = transaction.objectStore(THUMBNAIL_STORE_NAME);
    
    // ファイル名とサイズをキーとして使用
    const key = `${file.name}-${file.size}-${file.lastModified}`;
    
    return new Promise((resolve, reject) => {
      const request = store.get(key);
      request.onsuccess = () => {
        const result = request.result;
        if (result) {
          // Blob URLを生成
          const url = URL.createObjectURL(result);
          resolve(url);
        } else {
          resolve(null);
        }
      };
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('Failed to get cached thumbnail:', error);
    return null;
  }
}

/**
 * サムネイルをキャッシュに保存
 */
export async function cacheThumbnail(file: File, thumbnailBlob: Blob): Promise<void> {
  try {
    const db = await openThumbnailDB();
    const transaction = db.transaction([THUMBNAIL_STORE_NAME], 'readwrite');
    const store = transaction.objectStore(THUMBNAIL_STORE_NAME);
    
    const key = `${file.name}-${file.size}-${file.lastModified}`;
    store.put(thumbnailBlob, key);
  } catch (error) {
    console.error('Failed to cache thumbnail:', error);
  }
}

/**
 * 画像ファイルからサムネイルを取得（キャッシュを優先）
 */
export async function getThumbnail(file: File): Promise<string> {
  // キャッシュをチェック
  const cached = await getCachedThumbnail(file);
  if (cached) {
    return cached;
  }

  // サムネイルを生成
  const thumbnailUrl = await generateThumbnail(file);
  
  // Blob URLからBlobを取得してキャッシュ
  const response = await fetch(thumbnailUrl);
  const blob = await response.blob();
  await cacheThumbnail(file, blob);

  return thumbnailUrl;
}



