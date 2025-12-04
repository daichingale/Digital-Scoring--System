'use client';

import { useRouter } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { useMemo } from 'react';

interface ScoringCompletionButtonProps {
  currentImageId: string | null;
  onNextQuestion?: () => void;
}

export function ScoringCompletionButton({ currentImageId, onNextQuestion }: ScoringCompletionButtonProps) {
  const router = useRouter();
  const { images, currentImageId: currentId } = useScoringStore();
  
  const studentImages = images.filter((img) => !img.isTemplate);
  const currentImage = studentImages.find((img) => img.id === (currentImageId || currentId));
  
  // 採点状況をチェック
  const scoringStatus = useMemo(() => {
    if (!currentImage?.scoringDetails?.result) {
      return { allScored: false, totalQuestions: 0, scoredQuestions: 0 };
    }
    
    const result = currentImage.scoringDetails.result as any;
    const results = result.results || [];
    const totalQuestions = results.length;
    const scoredQuestions = results.filter((r: any) => 
      r.isCorrect !== undefined || r.earnedPoints !== undefined
    ).length;
    
    return {
      allScored: totalQuestions > 0 && scoredQuestions === totalQuestions,
      totalQuestions,
      scoredQuestions,
    };
  }, [currentImage?.scoringDetails]);
  
  const handleFinish = () => {
    router.push('/results');
  };
  
  const handleSaveAndContinue = () => {
    if (onNextQuestion) {
      onNextQuestion();
    }
  };
  
  const isAllScored = scoringStatus.allScored && scoringStatus.totalQuestions > 0;
  
  return (
    <div className="p-3 border-t border-[#3a3a3a] bg-[#252525] space-y-2">
      {scoringStatus.totalQuestions > 0 && (
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs text-[#a0a0a0]">
            採点進捗: <span className={isAllScored ? 'text-[#4ade80] font-semibold' : 'text-[#a0a0a0]'}>
              {scoringStatus.scoredQuestions} / {scoringStatus.totalQuestions} 問
            </span>
          </div>
          {isAllScored && (
            <div className="text-xs text-[#4ade80] font-semibold flex items-center gap-1">
              <span>✓</span>
              全て完了
            </div>
          )}
        </div>
      )}
      <div className="flex gap-2">
        <button
          onClick={handleSaveAndContinue}
          disabled={!onNextQuestion}
          className="flex-1 px-3 py-2 text-xs bg-[#4ade80] text-white rounded hover:bg-[#5ae890] transition-colors disabled:opacity-40 disabled:cursor-not-allowed font-semibold"
        >
          {isAllScored ? '✓ 次へ進む' : '採点を保存して次へ'}
        </button>
        <button
          onClick={handleFinish}
          className="flex-1 px-3 py-2 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors font-semibold"
        >
          {isAllScored ? '✓ 採点完了 → 結果画面へ' : '採点完了 → 結果画面へ'}
        </button>
      </div>
      {isAllScored && (
        <p className="text-[10px] text-[#707070] text-center mt-1">
          ※ 全ての問題の採点が完了しています。結果画面で確認できます。
        </p>
      )}
    </div>
  );
}

