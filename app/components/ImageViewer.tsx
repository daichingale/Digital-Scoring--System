'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useOCR } from '@/app/hooks/useOCR';
import { useScoringStore, ScoringImage } from '@/app/store/scoringStore';
import { useSettingsStore } from '@/app/store/settingsStore';
import { AutoScoringPanel } from './AutoScoringPanel';

interface ImageViewerProps {
  image: ScoringImage;
}

export function ImageViewer({ image }: ImageViewerProps) {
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
        }
      }
      
      updateImage(image.id, {
        ocrResult: text,
        processedAt: new Date(),
        scoringDetails: ocrAnnotations ? { ocrAnnotations } : undefined,
      });
    } catch (error) {
      console.error('OCR Error:', error);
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
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}
            className="px-3 py-1 border rounded"
          >
            −
          </button>
          <span className="text-sm">{(zoom * 100).toFixed(0)}%</span>
          <button
            onClick={() => setZoom((z) => Math.min(3, z + 0.1))}
            className="px-3 py-1 border rounded"
          >
            +
          </button>
          <button
            onClick={() => setZoom(1)}
            className="px-3 py-1 border rounded text-sm"
          >
            リセット
          </button>
          <div className="flex items-center gap-1 ml-4">
            <button
              type="button"
              onClick={() => rotateBy(-90)}
              className="px-2 py-1 border rounded text-xs"
            >
              ↺ 左90°
            </button>
            <button
              type="button"
              onClick={() => rotateBy(90)}
              className="px-2 py-1 border rounded text-xs"
            >
              右90° ↻
            </button>
          </div>
        </div>
        <button
          onClick={handleOCR}
          disabled={isProcessing}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
        >
          {isProcessing ? 'OCR処理中...' : 'OCR実行'}
        </button>
      </div>
      <div
        ref={containerRef}
        className="relative bg-gray-100 dark:bg-gray-900"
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
      <div className="border-t bg-white dark:bg-gray-800">
        {image.ocrResult && (
          <div className="p-4 border-b max-h-48 overflow-y-auto">
            <h3 className="font-semibold mb-2">OCR結果:</h3>
            <p className="text-sm whitespace-pre-wrap">{image.ocrResult}</p>
          </div>
        )}
        <div className="p-4">
          <AutoScoringPanel image={image} />
        </div>
      </div>
    </div>
  );
}

