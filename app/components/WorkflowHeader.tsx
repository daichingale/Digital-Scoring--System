'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import Link from 'next/link';

type WorkflowStep = {
  number: number;
  label: string;
  path: string;
  isActive: boolean;
  isCompleted: boolean;
};

export function WorkflowHeader() {
  const pathname = usePathname();
  const { images } = useScoringStore();
  const [isExpanded, setIsExpanded] = useState(false);
  
  const templateImages = images.filter((img) => img.isTemplate);
  const studentImages = images.filter((img) => !img.isTemplate);
  const hasTemplate = templateImages.length > 0;
  const hasTemplateBoxes = templateImages.some((img) => img.questionBoxes && img.questionBoxes.length > 0);
  const hasStudentImages = studentImages.length > 0;

  // 現在のステップを判定
  const getCurrentStep = (): number => {
    if (pathname === '/' || pathname === '/template/select') {
      return 1; // 見本画像選択
    } else if (pathname === '/template') {
      return 2; // 見本画像の枠編集
    } else if (pathname === '/student-upload') {
      return 3; // 生徒解答アップロード
    } else if (pathname === '/position-adjust') {
      return 4; // 位置合わせ
    } else if (pathname === '/cropped-scoring') {
      return 5; // 切り出し採点
    } else if (pathname === '/scoring' || pathname === '/scoring/setup') {
      return 6; // 採点（全体）
    }
    return 0; // その他のページ
  };

  const currentStep = getCurrentStep();

  const steps: WorkflowStep[] = [
    {
      number: 1,
      label: '見本画像選択',
      path: hasTemplate ? '/template/select' : '/',
      isActive: currentStep === 1,
      isCompleted: hasTemplate && currentStep > 1,
    },
    {
      number: 2,
      label: '見本画像の枠編集',
      path: '/template',
      isActive: currentStep === 2,
      isCompleted: hasTemplateBoxes && currentStep > 2,
    },
    {
      number: 3,
      label: '生徒解答アップロード',
      path: '/student-upload',
      isActive: currentStep === 3,
      isCompleted: hasStudentImages, // 生徒画像が1つでもあれば完了とみなす
    },
    {
      number: 4,
      label: '位置合わせ',
      path: '/position-adjust',
      isActive: currentStep === 4,
      isCompleted: currentStep > 4, // 切り出し採点ページ以降では完了とみなす
    },
    {
      number: 5,
      label: '切り出し採点',
      path: '/cropped-scoring',
      isActive: currentStep === 5,
      isCompleted: false,
    },
  ];

  // ワークフローに関係ないページでは表示しない（トップページも除外）
  if (currentStep === 0 || pathname === '/') {
    return null;
  }

  const activeStep = steps.find((s) => s.isActive);

  return (
    <div 
      className="sticky top-0 z-50 border-b border-[#3a3a3a] bg-[#252525] transition-all duration-200"
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
      onTouchStart={() => setIsExpanded(true)}
      style={{ minHeight: '48px' }}
    >
      <div className="max-w-7xl mx-auto px-2 md:px-4 transition-all duration-200 flex items-center" style={{ minHeight: '48px', paddingTop: isExpanded ? '1rem' : '0.5rem', paddingBottom: isExpanded ? '1rem' : '0.5rem' }}>
        {!isExpanded ? (
          // コンパクト表示: 現在のステップのみ
          <div className="flex items-center justify-center w-full">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 md:w-8 md:h-8 rounded-full border-2 border-[#ff764d] bg-[#ff764d]/20 flex items-center justify-center">
                <div className="w-4 h-4 md:w-5 md:h-5 rounded-full bg-[#ff764d] flex items-center justify-center">
                  <span className="text-white text-[10px] md:text-xs font-bold">{activeStep?.number}</span>
                </div>
              </div>
              <span className="text-[#ff764d] text-[10px] md:text-xs font-medium">
                {activeStep?.label}
              </span>
              <span className="text-[#707070] text-[9px] md:text-[10px] hidden sm:inline">
                ({currentStep} / {steps.length})
              </span>
            </div>
          </div>
        ) : (
          // 展開表示: 全ステップ
          <div className="flex items-center justify-center gap-1 md:gap-2 overflow-x-auto w-full">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center">
                <div className="flex flex-col items-center gap-1.5">
                  <Link
                    href={step.path}
                    className={`flex items-center justify-center transition-all ${
                      step.isActive
                        ? 'w-8 h-8 md:w-10 md:h-10'
                        : step.isCompleted
                        ? 'w-6 h-6 md:w-8 md:h-8'
                        : 'w-6 h-6 md:w-8 md:h-8'
                    }`}
                  >
                    {step.isActive ? (
                      // 現在のステップ: ◎ (大きく、強調)
                      <div className="w-8 h-8 md:w-10 md:h-10 rounded-full border-2 border-[#ff764d] bg-[#ff764d]/20 flex items-center justify-center">
                        <div className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-[#ff764d] flex items-center justify-center">
                          <span className="text-white text-xs md:text-sm font-bold">{step.number}</span>
                        </div>
                      </div>
                    ) : step.isCompleted ? (
                      // 完了したステップ: ○ (チェックマーク)
                      <div className="w-6 h-6 md:w-8 md:h-8 rounded-full border-2 border-[#4ade80] bg-[#4ade80]/20 flex items-center justify-center">
                        <span className="text-[#4ade80] text-[10px] md:text-xs font-bold">✓</span>
                      </div>
                    ) : (
                      // 未完了のステップ: ○ (小さく、薄い)
                      <div className="w-6 h-6 md:w-8 md:h-8 rounded-full border-2 border-[#3a3a3a] bg-[#1a1a1a] flex items-center justify-center">
                        <span className="text-[#707070] text-[10px] md:text-xs font-medium">{step.number}</span>
                      </div>
                    )}
                  </Link>
                  <span
                    className={`text-[9px] md:text-[10px] text-center transition-colors whitespace-nowrap ${
                      step.isActive
                        ? 'text-[#ff764d] font-medium'
                        : step.isCompleted
                        ? 'text-[#4ade80]'
                        : 'text-[#707070]'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className="mx-1 md:mx-2 flex items-center">
                    <div className={`h-0.5 w-4 md:w-8 transition-colors ${
                      step.isCompleted
                        ? 'bg-[#4ade80]'
                        : 'bg-[#3a3a3a]'
                    }`} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

