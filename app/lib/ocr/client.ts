import { createWorker } from 'tesseract.js';

export interface OCRResult {
  text: string;
  confidence: number;
}

let worker: ReturnType<typeof createWorker> | null = null;

/**
 * Tesseract.jsを使用したクライアントサイドOCR
 */
export async function recognizeText(
  imageFile: File | string,
  language: string = 'jpn'
): Promise<OCRResult> {
  try {
    if (!worker) {
      worker = await createWorker(language);
    }

    const { data } = await worker.recognize(imageFile);
    
    return {
      text: data.text,
      confidence: data.confidence,
    };
  } catch (error) {
    console.error('OCR Error:', error);
    throw new Error('OCR処理に失敗しました');
  }
}

/**
 * Workerを終了してリソースを解放
 */
export async function terminateOCRWorker() {
  if (worker) {
    await worker.terminate();
    worker = null;
  }
}


