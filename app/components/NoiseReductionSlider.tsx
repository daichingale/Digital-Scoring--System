'use client';

interface NoiseReductionSliderProps {
  strength: 'light' | 'medium' | 'strong';
  onStrengthChange: (strength: 'light' | 'medium' | 'strong') => void;
  onApply: () => void;
  isProcessing: boolean;
  className?: string;
}

/**
 * ノイズ除去のスライダーコンポーネント
 */
export function NoiseReductionSlider({
  strength,
  onStrengthChange,
  onApply,
  isProcessing,
  className = '',
}: NoiseReductionSliderProps) {
  const strengthValue = strength === 'light' ? 0 : strength === 'medium' ? 50 : 100;
  
  const handleValueChange = (value: number) => {
    if (value < 17) {
      onStrengthChange('light');
    } else if (value < 67) {
      onStrengthChange('medium');
    } else {
      onStrengthChange('strong');
    }
  };

  const strengthLabel = strength === 'light' ? '軽度' : strength === 'medium' ? '中程度' : '強';

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <span className="text-[9px] text-[#a0a0a0] mb-1 whitespace-nowrap">ノイズ除去</span>
      <div className="relative flex flex-col items-center">
        <input
          type="range"
          min={0}
          max={100}
          value={strengthValue}
          onChange={(e) => handleValueChange(parseInt(e.target.value))}
          className="vertical-slider"
          style={{
            writingMode: 'bt-lr',
            WebkitAppearance: 'slider-vertical',
            width: '20px',
            height: '120px',
          }}
        />
        <span className="text-[8px] text-[#707070] mt-1 whitespace-nowrap">
          {strengthLabel}
        </span>
      </div>
      <button
        onClick={onApply}
        disabled={isProcessing}
        className="mt-2 px-2 py-1 text-[9px] bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-50"
        title="適用"
      >
        {isProcessing ? '...' : '✓'}
      </button>
    </div>
  );
}

