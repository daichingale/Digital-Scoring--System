'use client';

interface PerspectiveButtonProps {
  isPerspectiveMode: boolean;
  onToggle: () => void;
  onApply: () => void;
  isProcessing: boolean;
  canApply: boolean;
  className?: string;
}

/**
 * 歪み補正ボタンコンポーネント
 */
export function PerspectiveButton({
  isPerspectiveMode,
  onToggle,
  onApply,
  isProcessing,
  canApply,
  className = '',
}: PerspectiveButtonProps) {
  return (
    <div className={`flex flex-col items-center gap-1 ${className}`}>
      <span className="text-[9px] text-[#a0a0a0] mb-1 whitespace-nowrap">歪み補正</span>
      <button
        onClick={onToggle}
        disabled={isProcessing}
        className={`px-2 py-1 text-[9px] rounded transition-colors ${
          isPerspectiveMode
            ? 'bg-[#ff764d] text-white'
            : 'bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#444444]'
        } disabled:opacity-50`}
        title={isPerspectiveMode ? 'モード終了' : '4点指定モード'}
      >
        {isPerspectiveMode ? '終了' : '4点'}
      </button>
      {isPerspectiveMode && (
        <button
          onClick={onApply}
          disabled={isProcessing || !canApply}
          className="px-2 py-1 text-[9px] bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-50"
          title="補正を適用"
        >
          {isProcessing ? '...' : '✓'}
        </button>
      )}
    </div>
  );
}

