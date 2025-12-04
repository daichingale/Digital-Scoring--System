'use client';

import { useMemo } from 'react';
import { useScoringStore } from '@/app/store/scoringStore';

export function ScoringProgressBar() {
  const { images } = useScoringStore();
  
  const studentImages = images.filter((img) => !img.isTemplate);
  
  // 採点進捗を計算
  const progress = useMemo(() => {
    if (studentImages.length === 0) {
      return { scored: 0, total: 0, percentage: 0 };
    }
    
    const scored = studentImages.filter((img) => img.score !== undefined && img.score > 0).length;
    const total = studentImages.length;
    const percentage = total > 0 ? Math.round((scored / total) * 100) : 0;
    
    return { scored, total, percentage };
  }, [studentImages]);
  
  if (studentImages.length === 0) {
    return null;
  }
  
  return (
    <div className="px-4 py-2 bg-[#1a1a1a] border-b border-[#3a3a3a]">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-[#e0e0e0]">全体の採点進捗</span>
          <span className="text-xs text-[#a0a0a0]">
            {progress.scored} / {progress.total} 枚
          </span>
        </div>
        <span className="text-xs font-semibold text-[#ff764d]">
          {progress.percentage}%
        </span>
      </div>
      <div className="w-full h-2 bg-[#2d2d2d] rounded-full overflow-hidden border border-[#3a3a3a]">
        <div
          className="h-full bg-gradient-to-r from-[#ff764d] to-[#ff8c6b] transition-all duration-300"
          style={{ width: `${progress.percentage}%` }}
        />
      </div>
    </div>
  );
}


