'use client';

import { useScoringStore, ScoringImage } from '@/app/store/scoringStore';
import { useState, useMemo, useRef, useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { getThumbnail } from '@/app/lib/image/thumbnail';
import { LazyImage } from '@/app/components/LazyImage';

interface ImageListProps {
  onSelectImage: (imageId: string) => void;
  currentImageId: string | null;
  filterByPageNumber?: number | null;
}

export function ImageList({ onSelectImage, currentImageId, filterByPageNumber }: ImageListProps) {
  const { images, removeImage } = useScoringStore();
  const [hoveredImageId, setHoveredImageId] = useState<string | null>(null);
  const [thumbnailUrls, setThumbnailUrls] = useState<Map<string, string>>(new Map());
  const parentRef = useRef<HTMLDivElement>(null);
  
  // 見本画像を除外し、ページ番号でフィルタリング
  const displayImages = useMemo(() => {
    return images.filter((img) => {
      if (img.isTemplate) return false;
      if (filterByPageNumber !== null && filterByPageNumber !== undefined) {
        return img.pageNumber === filterByPageNumber;
      }
      return true;
    });
  }, [images, filterByPageNumber]);

  // サムネイルを生成
  useEffect(() => {
    const loadThumbnails = async () => {
      const newThumbnails = new Map<string, string>();
      
      for (const image of displayImages) {
        if (!thumbnailUrls.has(image.id)) {
          try {
            const thumbnailUrl = await getThumbnail(image.file);
            newThumbnails.set(image.id, thumbnailUrl);
          } catch (error) {
            console.error('Failed to generate thumbnail:', error);
            // エラー時は元のURLを使用
            newThumbnails.set(image.id, image.url);
          }
        } else {
          newThumbnails.set(image.id, thumbnailUrls.get(image.id)!);
        }
      }
      
      setThumbnailUrls(newThumbnails);
    };

    loadThumbnails();
  }, [displayImages]);

  // クリーンアップ: サムネイルURLを解放
  useEffect(() => {
    return () => {
      thumbnailUrls.forEach((url) => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, []);

  // 仮想スクロール（パフォーマンス最適化）
  const virtualizer = useVirtualizer({
    count: displayImages.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 200, // 各アイテムの推定高さ
    overscan: 3, // 画面外のアイテム数（パフォーマンス最適化のため削減）
    // メモ化されたサイズ計算
    measureElement: (element) => {
      if (!element) return 200;
      return element.getBoundingClientRect().height;
    },
  });

  const handleDelete = (e: React.MouseEvent, imageId: string) => {
    e.stopPropagation();
    const confirmed = window.confirm('この画像を削除しますか？\nこの操作は取り消せません。');
    if (confirmed) {
      removeImage(imageId);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#1a1a1a]">
      <div className="px-3 py-2 border-b border-[#3a3a3a] bg-[#252525] flex items-center justify-between">
        <h2 className="text-xs font-semibold text-[#e0e0e0]">解答一覧</h2>
        <span className="text-[10px] text-[#707070]">
          {displayImages.length}件
          {filterByPageNumber !== null && filterByPageNumber !== undefined && ` (${filterByPageNumber}ページ目)`}
        </span>
      </div>
      
      <div ref={parentRef} className="flex-1 overflow-y-auto">
        {displayImages.length === 0 ? (
          <div className="p-4 text-center text-[10px] text-[#707070]">
            {filterByPageNumber !== null && filterByPageNumber !== undefined
              ? `${filterByPageNumber}ページ目の画像がありません`
              : '画像がありません'}
          </div>
        ) : (
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((virtualItem) => {
              const image = displayImages[virtualItem.index];
              const isSelected = image.id === currentImageId;
              const isHovered = hoveredImageId === image.id;
              const thumbnailUrl = thumbnailUrls.get(image.id) || image.url;
              
              return (
                <div
                  key={image.id}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: `${virtualItem.size}px`,
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                  className="px-2 pb-2"
                >
                  <div
                    onClick={() => onSelectImage(image.id)}
                    onMouseEnter={() => setHoveredImageId(image.id)}
                    onMouseLeave={() => setHoveredImageId(null)}
                    className={`
                      relative cursor-pointer rounded border transition-all h-full
                      ${isSelected 
                        ? 'border-[#ff764d] bg-[#ff764d]/10' 
                        : 'border-[#3a3a3a] bg-[#252525] hover:border-[#ff764d]/50 hover:bg-[#2d2d2d]'
                      }
                    `}
                  >
                    <div className="aspect-[3/4] relative overflow-hidden rounded-t">
                      <LazyImage
                        src={thumbnailUrl}
                        alt={`解答 ${image.className || ''} ${image.studentNumber || ''}`}
                        fill
                        objectFit="contain"
                        style={{
                          transform: `rotate(${image.rotation || 0}deg)`,
                        }}
                      />
                    </div>
                    <div className="p-2 space-y-1">
                      <div className="text-[9px] text-[#a0a0a0] truncate">
                        {image.testName || '無題のテスト'}
                      </div>
                      <div className="text-[8px] text-[#707070] truncate">
                        {image.className || 'クラス未設定'} {image.studentNumber || ''}
                        {image.studentName && ` - ${image.studentName}`}
                        {image.pageNumber && (
                          <span className="ml-1 text-[#ff764d]">({image.pageNumber}ページ目)</span>
                        )}
                      </div>
                      {image.score !== undefined && (
                        <div className="text-[9px] font-semibold text-[#ff764d]">
                          {image.score}点
                          {image.pageNumber && <span className="text-[8px] text-[#707070]"> ({image.pageNumber}ページ)</span>}
                        </div>
                      )}
                    </div>
                    
                    {(isHovered || isSelected) && (
                      <button
                        onClick={(e) => handleDelete(e, image.id)}
                        className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center bg-[#f87171] text-white rounded text-[10px] hover:bg-[#ff8181] transition-colors"
                        title="削除"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


