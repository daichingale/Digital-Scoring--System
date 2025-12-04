import { getOCRWorkerManager } from './worker';

export interface OCRResult {
  text: string;
  confidence: number;
}

/**
 * Tesseract.jsを使用したクライアントサイドOCR（Web Worker使用）
 */
export async function recognizeText(
  imageFile: File | string,
  language: string = 'jpn',
  onProgress?: (progress: number) => void
): Promise<OCRResult> {
  try {
    const workerManager = getOCRWorkerManager();
    return await workerManager.recognize(imageFile, onProgress);
  } catch (error) {
    console.error('OCR Error:', error);
    throw new Error('OCR処理に失敗しました');
  }
}

/**
 * Workerを終了してリソースを解放
 */
export async function terminateOCRWorker() {
  const { terminateOCRWorker: terminate } = await import('./worker');
  await terminate();
}


