'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { QuestionLayoutEditor } from '@/app/components/QuestionLayoutEditor';
import { AuthGuard } from '@/app/components/AuthGuard';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import Link from 'next/link';
import { ShortcutHelp } from '@/app/components/ShortcutHelp';
import { HelpModal } from '@/app/components/HelpModal';
import { TemplateAutoGenerator } from '@/app/components/TemplateAutoGenerator';
import { QuestionNumberCheckModal } from '@/app/components/QuestionNumberCheckModal';

function TemplateLayoutPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { images, currentImageId, setCurrentImage, clearAll, updateImage } = useScoringStore();
  const [showQuestionNumberModal, setShowQuestionNumberModal] = useState(false);
  const [questionNumberModalData, setQuestionNumberModalData] = useState<{
    issues: { startsFromOne: boolean; minNumber?: number; missingNumbers: number[] };
    onConfirm: () => void;
    onSkip: () => void;
  } | null>(null);
  const studentImages = images.filter((img) => !img.isTemplate);
  const imageIdFromUrl = searchParams.get('imageId');
  
  // 見本画像をすべて取得
  const templateImages = images.filter((img) => img.isTemplate);
  
  // 現在編集中の画像ID（URLパラメータまたは最初の見本画像）
  const [activeImageId, setActiveImageId] = useState<string | null>(
    imageIdFromUrl || templateImages[0]?.id || null
  );
  
  // URLパラメータから画像IDを取得、または最初の見本画像を取得
  const currentTemplateImage = activeImageId
    ? templateImages.find((img) => img.id === activeImageId)
    : (imageIdFromUrl
      ? templateImages.find((img) => img.id === imageIdFromUrl)
      : templateImages[0]);

  useEffect(() => {
    if (templateImages.length === 0) {
      // 見本画像が設定されていない場合、画像選択ページにリダイレクト
      router.push('/template/select');
      return;
    }
    
    // URLパラメータから画像IDを取得、または最初の見本画像を取得
    const targetImageId = imageIdFromUrl || templateImages[0]?.id;
    
    // アクティブな画像を設定
    if (targetImageId) {
      const targetImage = templateImages.find((img) => img.id === targetImageId);
      if (targetImage) {
        // activeImageIdが未設定または異なる場合、更新
        if (activeImageId !== targetImageId) {
          setActiveImageId(targetImageId);
        }
        // currentImageIdも更新
        if (currentImageId !== targetImageId) {
          setCurrentImage(targetImageId);
        }
      }
    }
  }, [templateImages, imageIdFromUrl, activeImageId, currentImageId, setCurrentImage, router]);

  if (templateImages.length === 0) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-lg text-[#707070]">見本画像が設定されていません</p>
          <p className="text-sm text-[#707070]">
            ホームページから見本画像をアップロードしてください
          </p>
          <button
            onClick={() => {
              if (images.length > 0) {
                const confirmed = window.confirm(
                  `ホームページに戻ります。\n\n読み込んだ画像（${images.length}枚）は削除されます。\nこの操作は取り消せません。\n\n続行しますか？`
                );
                if (confirmed) {
                  clearAll();
                  router.push('/');
                }
              } else {
                router.push('/');
              }
            }}
            className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            ホームページに戻る
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#1a1a1a]">
      <WorkflowHeader />
      {/* ヘッダー */}
      <div className="sticky top-[49px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-2 md:px-4 py-2.5 flex items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-2 md:gap-4">
            <button
              onClick={() => router.push('/template/select')}
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors cursor-pointer"
            >
              ← 画像選択に戻る
            </button>
            <h1 className="text-base font-semibold text-[#e0e0e0]">見本画像の枠編集</h1>
          </div>
          <div className="flex items-center gap-2">
            <ShortcutHelp />
            <HelpModal />
          </div>
        </div>
      </div>

      {/* 解答テンプレートアップロードセクション */}
      <div className="border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <details className="group">
            <summary className="cursor-pointer text-sm font-semibold text-[#e0e0e0] hover:text-[#ff764d] transition-colors flex items-center gap-2">
              <span className="text-xs">📄</span>
              <span>解答テンプレートをアップロード</span>
              <span className="text-xs text-[#707070] group-open:hidden">（クリックして展開）</span>
            </summary>
            <div className="mt-4 p-4 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
              <TemplateAutoGenerator />
            </div>
          </details>
        </div>
      </div>

      {/* ページタブ */}
      {templateImages.length > 1 && (
        <div className="border-b border-[#3a3a3a] bg-[#252525]">
          <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {templateImages.map((img, index) => {
              const isActive = img.id === activeImageId;
              return (
                <button
                  key={img.id}
                  onClick={() => {
                    setActiveImageId(img.id);
                    router.push(`/template?imageId=${img.id}`, { scroll: false });
                  }}
                  className={`px-2 md:px-4 py-1 md:py-2 text-[10px] md:text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#ff764d] text-white'
                      : 'bg-[#1a1a1a] text-[#a0a0a0] hover:bg-[#2d2d2d] hover:text-[#e0e0e0]'
                  }`}
                >
                  {index + 1}ページ目
                  {img.file.name && (
                    <span className="ml-2 text-[10px] opacity-75">
                      ({img.file.name.replace(/\.(png|jpg|jpeg)$/i, '')})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* メインコンテンツ */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {currentTemplateImage ? (
          <div className="flex-1 overflow-hidden">
            <QuestionLayoutEditor 
              image={currentTemplateImage} 
              readOnly={false} 
              isPositionAdjustMode={false}
            />
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-sm text-[#707070]">画像を読み込み中...</p>
          </div>
        )}
      </div>

      {/* フッター：次のステップへ */}
      {templateImages.some((img) => img.questionBoxes && img.questionBoxes.length > 0) && (
        <div className="border-t border-[#3a3a3a] bg-[#252525] p-4">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <Link
              href="/template/select"
              className="px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#a0a0a0] rounded hover:bg-[#444444] hover:text-[#e0e0e0] transition-colors text-center"
            >
              ← 画像選択に戻る
            </Link>
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href="/scoring/setup"
                className="px-4 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
              >
                ⚙️ テスト設定（配点など）
              </Link>
              <Link
                href="/student-upload"
                className="px-4 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
              >
                生徒解答をアップロード
              </Link>
              {studentImages.length === 0 ? (
                <button
                  onClick={() => {
                    // 問番号の連続性をチェック
                    const allBoxes = templateImages.flatMap((img) => img.questionBoxes || []);
                    if (allBoxes.length === 0) {
                      window.location.href = '/scoring';
                      return;
                    }
                    
                    const sortedNumbers = allBoxes
                      .map((box) => box.questionNumber)
                      .sort((a, b) => a - b);
                    
                    // 1から始まっているかチェック
                    const startsFromOne = sortedNumbers[0] === 1;
                    
                    // 隣り合う問番号の差が1でない場合、欠番がある
                    const missingNumbers: number[] = [];
                    for (let i = 0; i < sortedNumbers.length - 1; i++) {
                      const current = sortedNumbers[i];
                      const next = sortedNumbers[i + 1];
                      if (next - current > 1) {
                        // 欠番を追加（current+1 から next-1 まで）
                        for (let num = current + 1; num < next; num++) {
                          missingNumbers.push(num);
                        }
                      }
                    }
                    
                    // 1から始まっていない、または欠番がある場合
                    if (!startsFromOne || missingNumbers.length > 0) {
                      setQuestionNumberModalData({
                        issues: {
                          startsFromOne,
                          minNumber: sortedNumbers[0],
                          missingNumbers,
                        },
                        onConfirm: () => {
                          // 再割り当てを実行
                          templateImages.forEach((img) => {
                            if (img.questionBoxes && img.questionBoxes.length > 0) {
                              const sortedBoxes = [...img.questionBoxes].sort((a, b) => {
                                if (a.majorNumber !== undefined && b.majorNumber !== undefined) {
                                  if (a.majorNumber !== b.majorNumber) {
                                    return a.majorNumber - b.majorNumber;
                                  }
                                } else if (a.majorNumber !== undefined) {
                                  return -1;
                                } else if (b.majorNumber !== undefined) {
                                  return 1;
                                }
                                return a.questionNumber - b.questionNumber;
                              });
                              
                              const renumberedBoxes = sortedBoxes.map((box, index) => ({
                                ...box,
                                questionNumber: index + 1,
                              }));
                              
                              // ストアを更新
                              const { updateImage } = require('@/app/store/scoringStore').useScoringStore.getState();
                              updateImage(img.id, { questionBoxes: renumberedBoxes });
                            }
                          });
                          alert('問番号を再割り当てしました。');
                          router.push('/student-upload');
                        },
                        onSkip: () => {
                          router.push('/student-upload');
                        },
                      });
                      setShowQuestionNumberModal(true);
                    } else {
                      router.push('/student-upload');
                    }
                  }}
                  className="px-4 py-2 text-sm bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors font-medium"
                >
                  ✓ 完了して生徒解答アップロードへ →
                </button>
              ) : (
                <button
                  onClick={() => {
                    // 問番号の連続性をチェック
                    const allBoxes = templateImages.flatMap((img) => img.questionBoxes || []);
                    if (allBoxes.length === 0) {
                      router.push('/position-adjust');
                      return;
                    }
                    
                    const sortedNumbers = allBoxes
                      .map((box) => box.questionNumber)
                      .sort((a, b) => a - b);
                    
                    // 1から始まっているかチェック
                    const startsFromOne = sortedNumbers[0] === 1;
                    
                    // 隣り合う問番号の差が1でない場合、欠番がある
                    const missingNumbers: number[] = [];
                    for (let i = 0; i < sortedNumbers.length - 1; i++) {
                      const current = sortedNumbers[i];
                      const next = sortedNumbers[i + 1];
                      if (next - current > 1) {
                        // 欠番を追加（current+1 から next-1 まで）
                        for (let num = current + 1; num < next; num++) {
                          missingNumbers.push(num);
                        }
                      }
                    }
                    
                    // 1から始まっていない、または欠番がある場合
                    if (!startsFromOne || missingNumbers.length > 0) {
                      let message = '問番号に問題があります。\n\n';
                      if (!startsFromOne) {
                        message += `⚠️ 問番号が1から始まっていません（最小値: ${sortedNumbers[0]}）\n`;
                      }
                      if (missingNumbers.length > 0) {
                        message += `⚠️ 欠番: ${missingNumbers.join(', ')}\n`;
                      }
                      message += '\n問番号を1から連番で再割り当てしますか？\n\n「はい」: 再割り当てしてから次へ進む\n「いいえ」: そのまま次へ進む\n「キャンセル」: この画面に戻る';
                      const result = window.confirm(message);
                      if (result) {
                        // 再割り当てを実行
                        templateImages.forEach((img) => {
                          if (img.questionBoxes && img.questionBoxes.length > 0) {
                            const sortedBoxes = [...img.questionBoxes].sort((a, b) => {
                              if (a.majorNumber !== undefined && b.majorNumber !== undefined) {
                                if (a.majorNumber !== b.majorNumber) {
                                  return a.majorNumber - b.majorNumber;
                                }
                              } else if (a.majorNumber !== undefined) {
                                return -1;
                              } else if (b.majorNumber !== undefined) {
                                return 1;
                              }
                              return a.questionNumber - b.questionNumber;
                            });
                            
                            const renumberedBoxes = sortedBoxes.map((box, index) => ({
                              ...box,
                              questionNumber: index + 1,
                            }));
                            
                            updateImage(img.id, { questionBoxes: renumberedBoxes });
                          }
                        });
                        alert('問番号を再割り当てしました。');
                        router.push('/position-adjust');
                      } else {
                        // そのまま次へ進む
                        router.push('/position-adjust');
                      }
                    } else {
                      router.push('/position-adjust');
                    }
                  }}
                  className="px-4 py-2 text-sm bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors font-medium"
                >
                  ✓ 完了して位置合わせへ →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 問番号チェックモーダル */}
      {questionNumberModalData && (
        <QuestionNumberCheckModal
          isOpen={showQuestionNumberModal}
          onClose={() => {
            setShowQuestionNumberModal(false);
            setQuestionNumberModalData(null);
          }}
          onConfirm={questionNumberModalData.onConfirm}
          onCancel={() => {
            setShowQuestionNumberModal(false);
            setQuestionNumberModalData(null);
          }}
          message="問番号に問題があります。"
          issues={questionNumberModalData.issues}
        />
      )}
    </div>
  );
}

export default function TemplateLayoutPage() {
  return (
    <AuthGuard>
      <TemplateLayoutPageContent />
    </AuthGuard>
  );
}

