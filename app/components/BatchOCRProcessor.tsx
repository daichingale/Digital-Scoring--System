'use client';

import { useState, useCallback } from 'react';
import { useScoringStore, ScoringImage } from '@/app/store/scoringStore';
import { useOCR } from '@/app/hooks/useOCR';
import { useSettingsStore } from '@/app/store/settingsStore';
import { notifyOCRComplete, notifyBatchComplete } from '@/app/lib/notifications/notificationManager';

interface BatchOCRProcessorProps {
  images: ScoringImage[];
  onComplete?: () => void;
  onCancel?: () => void;
}

export function BatchOCRProcessor({ images, onComplete, onCancel }: BatchOCRProcessorProps) {
  const [processing, setProcessing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [errors, setErrors] = useState<Array<{ imageId: string; error: string }>>([]);
  const [paused, setPaused] = useState(false);
  const { recognize, isProcessing, error } = useOCR();
  const { updateImage } = useScoringStore();

  const processBatch = useCallback(async () => {
    if (images.length === 0) return;

    setProcessing(true);
    setCurrentIndex(0);
    setProgress(0);
    setErrors([]);
    setPaused(false);

    for (let i = 0; i < images.length; i++) {
      // 一時停止チェック
      while (paused) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      const image = images[i];
      setCurrentIndex(i + 1);
      setProgress(((i + 1) / images.length) * 100);

      try {
        const text = await recognize(image.file);
        
        // OCR座標情報も取得（サーバーサイドOCRの場合）
        let ocrAnnotations = null;
        if (useSettingsStore.getState().ocrProvider !== 'tesseract') {
          try {
            const formData = new FormData();
            formData.append('image', image.file);
            const response = await fetch('/api/ocr', {
              method: 'POST',
              body: formData,
            });
            if (response.ok) {
              const data = await response.json();
              ocrAnnotations = data.annotations || null;
            }
          } catch (e) {
            // 座標情報の取得に失敗しても続行
            console.warn('Failed to get OCR annotations:', e);
          }
        }
        
        updateImage(image.id, {
          ocrResult: text,
          processedAt: new Date(),
          scoringDetails: ocrAnnotations ? { ocrAnnotations } : undefined,
        });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'OCR処理に失敗しました';
        setErrors((prev) => [...prev, { imageId: image.id, error: errorMessage }]);
        console.error(`OCR error for image ${image.id}:`, err);
      }

      // 少し待機してから次の画像を処理（APIレート制限対策）
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    setProcessing(false);
    
    // 通知を表示
    if (errors.length === 0) {
      notifyBatchComplete(images.length, 0);
    } else {
      notifyBatchComplete(images.length - errors.length, errors.length);
    }
    
    if (onComplete) {
      onComplete();
    }
  }, [images, recognize, updateImage, paused, onComplete]);

  const handlePause = () => {
    setPaused(true);
  };

  const handleResume = () => {
    setPaused(false);
  };

  const handleCancel = () => {
    setProcessing(false);
    setPaused(false);
    if (onCancel) {
      onCancel();
    }
  };

  if (!processing && currentIndex === 0) {
    return (
      <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-[#e0e0e0]">
            バッチOCR処理
          </h3>
          <span className="text-xs text-[#707070]">
            {images.length}件の画像を処理します
          </span>
        </div>
        <button
          onClick={processBatch}
          disabled={images.length === 0}
          className="w-full px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
        >
          一括OCR処理を開始
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#e0e0e0]">
          バッチOCR処理中
        </h3>
        <span className="text-xs text-[#707070]">
          {currentIndex} / {images.length}
        </span>
      </div>

      {/* プログレスバー */}
      <div className="w-full bg-[#1a1a1a] rounded-full h-2">
        <div
          className="bg-[#ff764d] h-2 rounded-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="text-xs text-[#a0a0a0]">
        処理中: {images[currentIndex - 1]?.testName || images[currentIndex - 1]?.id.slice(-6) || '不明'}
      </div>

      {/* エラー表示 */}
      {errors.length > 0 && (
        <div className="bg-[#f87171]/10 border border-[#f87171] rounded p-2">
          <p className="text-xs font-semibold text-[#f87171] mb-1">
            エラーが発生しました ({errors.length}件)
          </p>
          <div className="max-h-32 overflow-y-auto space-y-1">
            {errors.map((err, idx) => (
              <p key={idx} className="text-[10px] text-[#f87171]">
                {err.imageId.slice(-6)}: {err.error}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* コントロールボタン */}
      <div className="flex gap-2">
        {paused ? (
          <button
            onClick={handleResume}
            className="flex-1 px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            再開
          </button>
        ) : (
          <button
            onClick={handlePause}
            disabled={!processing}
            className="flex-1 px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            一時停止
          </button>
        )}
        <button
          onClick={handleCancel}
          disabled={!processing}
          className="flex-1 px-3 py-1.5 text-xs border border-[#f87171] text-[#f87171] rounded hover:bg-[#f87171]/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          キャンセル
        </button>
      </div>
    </div>
  );
}

