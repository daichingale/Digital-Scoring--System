/**
 * Web WorkerでのOCR処理
 * Tesseract.jsをWeb Workerで実行してUIブロッキングを回避
 */

import { createWorker } from 'tesseract.js';

export interface OCRWorkerMessage {
  type: 'recognize' | 'terminate';
  id: string;
  imageData?: string; // Base64エンコードされた画像データ
  language?: string;
}

export interface OCRWorkerResponse {
  id: string;
  type: 'success' | 'error' | 'progress';
  text?: string;
  confidence?: number;
  progress?: number;
  error?: string;
}

/**
 * OCR Workerを管理するクラス
 */
class OCRWorkerManager {
  private worker: ReturnType<typeof createWorker> | null = null;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;

  /**
   * Workerを初期化
   */
  async initialize(language: string = 'jpn'): Promise<void> {
    if (this.isInitialized && this.worker) {
      return;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        this.worker = await createWorker(language);
        this.isInitialized = true;
      } catch (error) {
        console.error('Failed to initialize OCR worker:', error);
        this.initPromise = null;
        throw error;
      }
    })();

    return this.initPromise;
  }

  /**
   * 画像を認識
   */
  async recognize(imageFile: File | string, onProgress?: (progress: number) => void): Promise<{
    text: string;
    confidence: number;
  }> {
    if (!this.worker || !this.isInitialized) {
      await this.initialize();
    }

    if (!this.worker) {
      throw new Error('OCR worker not initialized');
    }

    try {
      const { data } = await this.worker.recognize(imageFile, {
        logger: (m) => {
          if (m.status === 'recognizing text' && onProgress) {
            onProgress(m.progress || 0);
          }
        },
      });

      return {
        text: data.text,
        confidence: data.confidence,
      };
    } catch (error) {
      console.error('OCR recognition error:', error);
      throw new Error('OCR処理に失敗しました');
    }
  }

  /**
   * Workerを終了
   */
  async terminate(): Promise<void> {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
      this.isInitialized = false;
      this.initPromise = null;
    }
  }
}

// シングルトンインスタンス
let workerManager: OCRWorkerManager | null = null;

/**
 * OCR Worker Managerを取得
 */
export function getOCRWorkerManager(): OCRWorkerManager {
  if (!workerManager) {
    workerManager = new OCRWorkerManager();
  }
  return workerManager;
}

/**
 * OCR Workerを終了
 */
export async function terminateOCRWorker(): Promise<void> {
  if (workerManager) {
    await workerManager.terminate();
    workerManager = null;
  }
}



