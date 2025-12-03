import { useState, useCallback } from 'react';
import { recognizeText } from '@/app/lib/ocr/client';
import { useSettingsStore } from '@/app/store/settingsStore';
import { getUserFriendlyErrorMessage } from '@/app/lib/errors/errorMessages';
import { calculateImageHash, getOCRCache, saveOCRCache } from '@/app/lib/ocr/cache';

export interface UseOCRReturn {
  recognize: (imageFile: File) => Promise<string>;
  isProcessing: boolean;
  error: string | null;
}

/**
 * OCR処理を行うカスタムフック
 */
export function useOCR(): UseOCRReturn {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { ocrProvider } = useSettingsStore();

  const recognize = useCallback(
    async (imageFile: File): Promise<string> => {
      setIsProcessing(true);
      setError(null);

      try {
        // キャッシュをチェック
        const imageHash = await calculateImageHash(imageFile);
        const cached = await getOCRCache(imageHash);
        
        if (cached) {
          setIsProcessing(false);
          return cached.text;
        }

        // キャッシュにない場合はOCR処理を実行
        let text: string;
        let confidence: number;
        let annotations: any[] | undefined;

        if (ocrProvider === 'tesseract') {
          // クライアントサイドOCR
          const result = await recognizeText(imageFile, 'jpn');
          text = result.text;
          confidence = result.confidence;
        } else {
          // サーバーサイドOCR
          const formData = new FormData();
          formData.append('image', imageFile);

          const response = await fetch('/api/ocr', {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) {
            throw new Error('OCR API呼び出しに失敗しました');
          }

          const data = await response.json();
          text = data.text;
          confidence = data.confidence || 1.0;
          annotations = data.annotations;
        }

        // キャッシュに保存
        const { ocrCacheExpiryDays } = useSettingsStore.getState();
        await saveOCRCache(
          imageHash,
          text,
          confidence,
          annotations,
          ocrCacheExpiryDays || 30
        );

        setIsProcessing(false);
        return text;
      } catch (err) {
        const errorMessage = getUserFriendlyErrorMessage(err);
        setError(errorMessage);
        setIsProcessing(false);
        throw err;
      }
    },
    [ocrProvider]
  );

  return { recognize, isProcessing, error };
}


