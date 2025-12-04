'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useIntersectionObserver } from '@/app/hooks/useIntersectionObserver';

interface LazyImageProps {
  src: string;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  className?: string;
  style?: React.CSSProperties;
  objectFit?: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  placeholder?: 'blur' | 'empty';
  blurDataURL?: string;
}

/**
 * 遅延読み込み対応の画像コンポーネント
 * Intersection Observerを使用して表示領域に入ったときのみ読み込む
 */
export function LazyImage({
  src,
  alt,
  fill = false,
  width,
  height,
  className = '',
  style = {},
  objectFit = 'contain',
  placeholder = 'empty',
  blurDataURL,
}: LazyImageProps) {
  const [shouldLoad, setShouldLoad] = useState(false);
  const [imageRef, isIntersecting] = useIntersectionObserver<HTMLDivElement>({
    threshold: 0.1,
    rootMargin: '100px', // 100px前から読み込み開始
    enabled: !shouldLoad,
  });

  useEffect(() => {
    if (isIntersecting && !shouldLoad) {
      setShouldLoad(true);
    }
  }, [isIntersecting, shouldLoad]);

  return (
    <div
      ref={imageRef}
      className={className}
      style={fill ? { position: 'relative', width: '100%', height: '100%', ...style } : style}
    >
      {shouldLoad ? (
        <Image
          src={src}
          alt={alt}
          fill={fill}
          width={fill ? undefined : width}
          height={fill ? undefined : height}
          className={fill ? `object-${objectFit}` : className}
          loading="lazy"
          unoptimized
          placeholder={placeholder}
          blurDataURL={blurDataURL}
          style={style}
        />
      ) : (
        <div
          className={`bg-[#2d2d2d] animate-pulse ${fill ? 'w-full h-full' : ''}`}
          style={fill ? {} : { width: width || 200, height: height || 200 }}
        >
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-xs text-[#707070]">読み込み中...</div>
          </div>
        </div>
      )}
    </div>
  );
}


