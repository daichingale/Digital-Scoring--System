'use client';

interface AutoTrimButtonProps {
  onApply: () => void;
  isProcessing: boolean;
  className?: string;
}

/**
 * 自動トリミングボタンコンポーネント
 */
export function AutoTrimButton({
  onApply,
  isProcessing,
  className = '',
}: AutoTrimButtonProps) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <span className="text-[9px] text-[#a0a0a0] mb-1 whitespace-nowrap">自動トリミング</span>
      <button
        onClick={onApply}
        disabled={isProcessing}
        className="px-2 py-1 text-[9px] bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-50"
        title="余白を自動除去"
      >
        {isProcessing ? '...' : '✂'}
      </button>
    </div>
  );
}

