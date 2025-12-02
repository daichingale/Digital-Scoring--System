import { useState, useCallback } from 'react';
import { recognizeText } from '@/app/lib/ocr/client';
import { useSettingsStore } from '@/app/store/settingsStore';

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
        if (ocrProvider === 'tesseract') {
          // クライアントサイドOCR
          const result = await recognizeText(imageFile, 'jpn');
          setIsProcessing(false);
          return result.text;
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
          setIsProcessing(false);
          // 座標情報も返す（オプション）
          return data.text;
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'OCR処理に失敗しました';
        setError(errorMessage);
        setIsProcessing(false);
        throw err;
      }
    },
    [ocrProvider]
  );

  return { recognize, isProcessing, error };
}


