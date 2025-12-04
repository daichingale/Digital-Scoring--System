'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useOCR } from '@/app/hooks/useOCR';
import { useScoringStore, ScoringImage } from '@/app/store/scoringStore';
import { useSettingsStore } from '@/app/store/settingsStore';
import { AutoScoringPanel } from './AutoScoringPanel';
import { ImageQualityPanel } from './ImageQualityPanel';
import { getUserFriendlyErrorMessage } from '@/app/lib/errors/errorMessages';
import { notifyOCRComplete } from '@/app/lib/notifications/notificationManager';

interface ImageViewerProps {
  image: ScoringImage;
  onAllQuestionsScored?: () => void; // 全ての問題が採点済みになったときのコールバック
}

export function ImageViewer({ image, onAllQuestionsScored }: ImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const { recognize, isProcessing } = useOCR();
  const { updateImage } = useScoringStore();

  const rotation = image.rotation ?? 0;

  const rotateBy = (delta: number) => {
    const current = image.rotation ?? 0;
    const next = (((current + delta) % 360) + 360) % 360;
    updateImage(image.id, { rotation: next });
  };

  const handleOCR = async () => {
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
      
      // OCR完了通知
      notifyOCRComplete(image.testName || image.file.name);
    } catch (error) {
      console.error('OCR Error:', error);
      const message = getUserFriendlyErrorMessage(error);
      alert(`OCR処理に失敗しました: ${message}`);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom((prev) => Math.max(0.5, Math.min(3, prev * delta)));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    }
  };


  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseMove = (e: MouseEvent) => {
        setPosition({
          x: e.clientX - dragStart.x,
          y: e.clientY - dragStart.y,
        });
      };
      
      document.addEventListener('mousemove', handleGlobalMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleGlobalMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, dragStart]);

  return (
    <div className="flex flex-col h-full">
      {/* ツールバー - Ableton Live風 */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}
            className="px-2 py-1 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
          >
            −
          </button>
          <span className="text-[10px] text-[#a0a0a0] min-w-[35px] text-center">{(zoom * 100).toFixed(0)}%</span>
          <button
            onClick={() => setZoom((z) => Math.min(3, z + 0.1))}
            className="px-2 py-1 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
          >
            +
          </button>
          <button
            onClick={() => setZoom(1)}
            className="px-2 py-1 text-[10px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
          >
            リセット
          </button>
          <span className="h-4 w-px bg-[#3a3a3a] mx-1" />
          <button
            type="button"
            onClick={() => rotateBy(-90)}
            className="px-2 py-1 text-[10px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
          >
            ↺ 左90°
          </button>
          <button
            type="button"
            onClick={() => rotateBy(90)}
            className="px-2 py-1 text-[10px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
          >
            右90° ↻
          </button>
        </div>
        <button
          onClick={handleOCR}
          disabled={isProcessing}
          className="px-3 py-1.5 bg-[#ff764d] text-white text-[10px] rounded hover:bg-[#ff8c6b] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          {isProcessing ? 'OCR処理中...' : 'OCR実行'}
        </button>
      </div>
      <div
        ref={containerRef}
        className="relative bg-[#1a1a1a]"
        style={{ height: '600px', overflow: 'hidden' }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
      >
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${zoom}) rotate(${rotation}deg)`,
            transition: isDragging ? 'none' : 'transform 0.1s',
          }}
        >
          <Image
            src={image.url}
            alt="採点画像"
            width={800}
            height={1000}
            className="max-w-full max-h-full object-contain"
            unoptimized
          />
        </div>
      </div>
      <div className="border-t border-[#3a3a3a] bg-[#252525]">
        <ImageQualityPanel image={image} />
        {image.ocrResult && (
          <div className="p-3 border-b border-[#3a3a3a] max-h-48 overflow-y-auto">
            <h3 className="text-[10px] font-semibold mb-1.5 text-[#e0e0e0]">OCR結果:</h3>
            <p className="text-[10px] whitespace-pre-wrap text-[#a0a0a0]">{image.ocrResult}</p>
          </div>
        )}
        <div className="p-3">
          <AutoScoringPanel image={image} onAllQuestionsScored={onAllQuestionsScored} />
        </div>
      </div>
    </div>
  );
}

