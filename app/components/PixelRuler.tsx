'use client';

interface PixelRulerProps {
  imageDisplayWidth: number;
  imageDisplayHeight: number;
  imageOffsetX: number;
  imageOffsetY: number;
  naturalWidth: number;
  naturalHeight: number;
  containerWidth: number;
  containerHeight: number;
}

/**
 * 画像の周りにpx目盛りを表示するコンポーネント
 */
export function PixelRuler({
  imageDisplayWidth,
  imageDisplayHeight,
  imageOffsetX,
  imageOffsetY,
  naturalWidth,
  naturalHeight,
  containerWidth,
  containerHeight,
}: PixelRulerProps) {
  // 目盛りの間隔（px単位、画像の実際のサイズに基づく）
  const tickInterval = 50; // 50pxごとに目盛り
  const majorTickInterval = 200; // 200pxごとに太い目盛り
  
  // 画像の表示サイズに対する実際のサイズの比率
  const scaleX = naturalWidth / imageDisplayWidth;
  const scaleY = naturalHeight / imageDisplayHeight;
  
  // 目盛りの数
  const numTicksX = Math.ceil(naturalWidth / tickInterval);
  const numTicksY = Math.ceil(naturalHeight / tickInterval);
  
  // 上側の目盛り
  const topTicks = Array.from({ length: numTicksX + 1 }, (_, i) => {
    const px = i * tickInterval;
    const displayX = (px / scaleX) + imageOffsetX;
    const isMajor = px % majorTickInterval === 0;
    return { px, displayX, isMajor };
  });
  
  // 下側の目盛り
  const bottomTicks = Array.from({ length: numTicksX + 1 }, (_, i) => {
    const px = i * tickInterval;
    const displayX = (px / scaleX) + imageOffsetX;
    const isMajor = px % majorTickInterval === 0;
    return { px, displayX, isMajor };
  });
  
  // 左側の目盛り
  const leftTicks = Array.from({ length: numTicksY + 1 }, (_, i) => {
    const px = i * tickInterval;
    const displayY = (px / scaleY) + imageOffsetY;
    const isMajor = px % majorTickInterval === 0;
    return { px, displayY, isMajor };
  });
  
  // 右側の目盛り
  const rightTicks = Array.from({ length: numTicksY + 1 }, (_, i) => {
    const px = i * tickInterval;
    const displayY = (px / scaleY) + imageOffsetY;
    const isMajor = px % majorTickInterval === 0;
    return { px, displayY, isMajor };
  });

  return (
    <>
      {/* 上側の目盛り */}
      <div
        className="absolute left-0 pointer-events-none z-10"
        style={{
          top: `${imageOffsetY - 20}px`,
          width: `${imageDisplayWidth}px`,
          height: '20px',
          left: `${imageOffsetX}px`,
        }}
      >
        {topTicks.map((tick) => (
          <div
            key={`top-${tick.px}`}
            className="absolute top-0 flex flex-col items-center"
            style={{
              left: `${tick.displayX - imageOffsetX}px`,
              transform: 'translateX(-50%)',
            }}
          >
            <div
              className={`bg-[#3a3a3a] ${tick.isMajor ? 'w-px h-4' : 'w-px h-2'}`}
            />
            {tick.isMajor && (
              <span className="text-[8px] text-[#707070] mt-0.5 whitespace-nowrap">
                {tick.px}px
              </span>
            )}
          </div>
        ))}
      </div>

      {/* 下側の目盛り */}
      <div
        className="absolute left-0 pointer-events-none z-10"
        style={{
          top: `${imageOffsetY + imageDisplayHeight}px`,
          width: `${imageDisplayWidth}px`,
          height: '20px',
          left: `${imageOffsetX}px`,
        }}
      >
        {bottomTicks.map((tick) => (
          <div
            key={`bottom-${tick.px}`}
            className="absolute top-0 flex flex-col items-center"
            style={{
              left: `${tick.displayX - imageOffsetX}px`,
              transform: 'translateX(-50%)',
            }}
          >
            {tick.isMajor && (
              <span className="text-[8px] text-[#707070] mb-0.5 whitespace-nowrap">
                {tick.px}px
              </span>
            )}
            <div
              className={`bg-[#3a3a3a] ${tick.isMajor ? 'w-px h-4' : 'w-px h-2'}`}
            />
          </div>
        ))}
      </div>

      {/* 左側の目盛り */}
      <div
        className="absolute top-0 pointer-events-none z-10"
        style={{
          left: `${imageOffsetX - 50}px`,
          width: '50px',
          height: `${imageDisplayHeight}px`,
          top: `${imageOffsetY}px`,
        }}
      >
        {leftTicks.map((tick) => (
          <div
            key={`left-${tick.px}`}
            className="absolute left-0 flex items-center"
            style={{
              top: `${tick.displayY - imageOffsetY}px`,
              transform: 'translateY(-50%)',
            }}
          >
            <div
              className={`bg-[#3a3a3a] ${tick.isMajor ? 'w-4 h-px' : 'w-2 h-px'}`}
            />
            {tick.isMajor && (
              <span className="text-[8px] text-[#707070] ml-1 whitespace-nowrap">
                {tick.px}px
              </span>
            )}
          </div>
        ))}
      </div>

      {/* 右側の目盛り */}
      <div
        className="absolute top-0 pointer-events-none z-10"
        style={{
          left: `${imageOffsetX + imageDisplayWidth}px`,
          width: '50px',
          height: `${imageDisplayHeight}px`,
          top: `${imageOffsetY}px`,
        }}
      >
        {rightTicks.map((tick) => (
          <div
            key={`right-${tick.px}`}
            className="absolute right-0 flex items-center"
            style={{
              top: `${tick.displayY - imageOffsetY}px`,
              transform: 'translateY(-50%)',
            }}
          >
            {tick.isMajor && (
              <span className="text-[8px] text-[#707070] mr-1 whitespace-nowrap">
                {tick.px}px
              </span>
            )}
            <div
              className={`bg-[#3a3a3a] ${tick.isMajor ? 'w-4 h-px' : 'w-2 h-px'}`}
            />
          </div>
        ))}
      </div>
    </>
  );
}

