'use client';

import { useState, useEffect } from 'react';

interface QuestionNumberCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  message: string;
  issues: {
    startsFromOne: boolean;
    minNumber?: number;
    missingNumbers: number[];
  };
}

export function QuestionNumberCheckModal({
  isOpen,
  onClose,
  onConfirm,
  onCancel,
  message,
  issues,
}: QuestionNumberCheckModalProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
    }
  }, [isOpen]);

  if (!isOpen && !isVisible) return null;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleCancel();
    }
  };

  const handleConfirm = () => {
    setIsVisible(false);
    setTimeout(() => {
      onConfirm();
    }, 200);
  };

  const handleCancel = () => {
    setIsVisible(false);
    setTimeout(() => {
      onCancel();
    }, 200);
  };

  const handleSkip = () => {
    setIsVisible(false);
    setTimeout(() => {
      onClose();
    }, 200);
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center transition-opacity duration-200 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={handleBackdropClick}
    >
      {/* オーバーレイ */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      
      {/* モーダル */}
      <div
        className={`relative bg-[#252525] border border-[#3a3a3a] rounded-lg shadow-2xl max-w-md w-full mx-4 transform transition-all duration-200 ${
          isVisible ? 'scale-100 translate-y-0' : 'scale-95 translate-y-4'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="px-6 py-4 border-b border-[#3a3a3a]">
          <h2 className="text-lg font-semibold text-[#e0e0e0]">問番号の確認</h2>
        </div>

        {/* コンテンツ */}
        <div className="px-6 py-4 space-y-4">
          <p className="text-sm text-[#a0a0a0] leading-relaxed">
            {message}
          </p>

          {/* 問題の詳細 */}
          <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4 space-y-2">
            {!issues.startsFromOne && issues.minNumber !== undefined && (
              <div className="flex items-start gap-2">
                <span className="text-yellow-400 text-sm">⚠️</span>
                <div className="flex-1">
                  <p className="text-xs font-medium text-[#e0e0e0]">
                    問番号が1から始まっていません
                  </p>
                  <p className="text-xs text-[#707070] mt-0.5">
                    最小値: {issues.minNumber}
                  </p>
                </div>
              </div>
            )}
            {issues.missingNumbers.length > 0 && (
              <div className="flex items-start gap-2">
                <span className="text-yellow-400 text-sm">⚠️</span>
                <div className="flex-1">
                  <p className="text-xs font-medium text-[#e0e0e0]">
                    欠番があります
                  </p>
                  <p className="text-xs text-[#707070] mt-0.5">
                    {issues.missingNumbers.length > 10
                      ? `${issues.missingNumbers.slice(0, 10).join(', ')} ... (他${issues.missingNumbers.length - 10}個)`
                      : issues.missingNumbers.join(', ')}
                  </p>
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-[#707070] leading-relaxed">
            問番号を1から連番で再割り当てしますか？
          </p>
        </div>

        {/* フッター */}
        <div className="px-6 py-4 border-t border-[#3a3a3a] flex items-center justify-end gap-2">
          <button
            onClick={handleCancel}
            className="px-4 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#a0a0a0] rounded hover:bg-[#444444] hover:text-[#e0e0e0] transition-colors"
          >
            キャンセル
          </button>
          <button
            onClick={handleSkip}
            className="px-4 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#a0a0a0] rounded hover:bg-[#444444] hover:text-[#e0e0e0] transition-colors"
          >
            そのまま次へ
          </button>
          <button
            onClick={handleConfirm}
            className="px-4 py-2 text-sm bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors font-medium"
          >
            再割り当てして次へ
          </button>
        </div>
      </div>
    </div>
  );
}

