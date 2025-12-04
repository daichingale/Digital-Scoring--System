'use client';

interface VerticalSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  className?: string;
}

/**
 * 縦方向のスライダーコンポーネント
 */
export function VerticalSlider({
  label,
  value,
  min,
  max,
  onChange,
  className = '',
}: VerticalSliderProps) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <span className="text-[9px] text-[#a0a0a0] mb-1 whitespace-nowrap">{label}</span>
      <div className="relative flex flex-col items-center">
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="vertical-slider"
          style={{
            writingMode: 'bt-lr',
            WebkitAppearance: 'slider-vertical',
            width: '20px',
            height: '120px',
          }}
        />
        <span className="text-[8px] text-[#707070] mt-1 whitespace-nowrap">
          {value > 0 ? '+' : ''}{value}
        </span>
      </div>
    </div>
  );
}

