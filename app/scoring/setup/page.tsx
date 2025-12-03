'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { useTestConfigStore, TestType, ThreePerspectivesConfig } from '@/app/store/testConfigStore';
import { AuthGuard } from '@/app/components/AuthGuard';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import Link from 'next/link';
import { useSession } from 'next-auth/react';

function TestSetupPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const imageId = searchParams.get('imageId');
  const { images } = useScoringStore();
  const { configs, addConfig, updateConfig, getConfigByImageId } = useTestConfigStore();
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id || null;

  const currentImage = imageId ? images.find((img) => img.id === imageId) : null;
  const existingConfig = imageId ? getConfigByImageId(imageId) : null;

  const [testType, setTestType] = useState<TestType>(existingConfig?.testType || 'regular');
  const [questionPoints, setQuestionPoints] = useState<Array<{ questionNumber: number; majorNumber?: number; points: number }>>(
    existingConfig?.questionPoints || []
  );
  const [threePerspectives, setThreePerspectives] = useState<ThreePerspectivesConfig>(
    existingConfig?.threePerspectives || {
      enabled: false,
      knowledge: 0,
      thinking: 0,
      attitude: 0,
    }
  );

  // レイアウト情報から問題数を取得（notesに保存されている場合）
  useEffect(() => {
    if (currentImage?.notes && questionPoints.length === 0 && !existingConfig) {
      try {
        const layoutData = JSON.parse(currentImage.notes);
        if (layoutData.normalizedBoxes && Array.isArray(layoutData.normalizedBoxes)) {
          const boxes = layoutData.normalizedBoxes.map((box: any) => ({
            questionNumber: box.questionNumber || 0,
            majorNumber: box.majorNumber,
            points: 1, // デフォルトは1点
          }));
          setQuestionPoints(boxes);
        }
      } catch (e) {
        // notesがJSONでない場合は無視
      }
    }
  }, [currentImage, questionPoints.length, existingConfig]);

  const totalPoints = questionPoints.reduce((sum, q) => sum + q.points, 0);
  const threePerspectivesTotal = threePerspectives.enabled
    ? threePerspectives.knowledge + threePerspectives.thinking + threePerspectives.attitude
    : 0;

  const handleSave = () => {
    if (!imageId || !currentImage) {
      alert('画像が選択されていません');
      return;
    }

    // 配点が設定されていない場合、警告を出すが保存は可能にする
    if (questionPoints.length === 0) {
      const confirmed = window.confirm(
        '問題の配点が設定されていません。\n\n後からでも配点を設定できますが、採点には配点が必要です。\n\nこのまま保存しますか？'
      );
      if (!confirmed) {
        return;
      }
    }

    if (threePerspectives.enabled && threePerspectivesTotal === 0) {
      alert('3観点評価を有効にした場合、各観点の配点を設定してください');
      return;
    }

    if (existingConfig) {
      updateConfig(existingConfig.id, {
        testType,
        questionPoints,
        threePerspectives: threePerspectives.enabled ? threePerspectives : undefined,
        totalPoints,
      });
    } else {
      addConfig({
        imageId,
        testType,
        questionPoints,
        threePerspectives: threePerspectives.enabled ? threePerspectives : undefined,
        totalPoints,
        userId: userId || undefined,
      });
    }

    // 採点ページに戻る
    router.push(`/scoring?imageId=${imageId}`);
  };

  const handleUpdateQuestionPoint = (index: number, points: number) => {
    const updated = [...questionPoints];
    updated[index] = { ...updated[index], points: Math.max(0, points) };
    setQuestionPoints(updated);
  };

  if (!currentImage) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg text-[#707070]">画像が選択されていません</p>
          <Link
            href="/scoring"
            className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            採点ページに戻る
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0]">
      <WorkflowHeader />
      {/* ヘッダー */}
      <div className="sticky top-[49px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href={`/scoring?imageId=${imageId}`}
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              ← レイアウト編集に戻る
            </Link>
            <h1 className="text-base font-semibold text-[#e0e0e0]">テスト設定</h1>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-8">
        <div className="space-y-6">
          {/* テスト情報 */}
          <section className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#e0e0e0] mb-4">テスト情報</h2>
            
            <div>
              <label className="block text-sm font-medium mb-2 text-[#a0a0a0]">テストの種類</label>
              <select
                value={testType}
                onChange={(e) => setTestType(e.target.value as TestType)}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
              >
                <option value="regular">通常テスト</option>
                <option value="periodic">定期テスト</option>
                <option value="achievement">実力テスト</option>
                <option value="custom">カスタム</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-[#a0a0a0]">合計点</label>
                <span className="text-lg font-semibold text-[#ff764d]">{totalPoints}点</span>
              </div>
              <p className="text-xs text-[#707070]">各問題の配点を設定すると自動計算されます</p>
            </div>
          </section>

          {/* 問題ごとの配点 */}
          <section className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#e0e0e0]">問題ごとの配点</h2>
              {questionPoints.length > 0 && (
                <button
                  onClick={() => {
                    const newPoints = questionPoints.map((q) => ({ ...q, points: 1 }));
                    setQuestionPoints(newPoints);
                  }}
                  className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                >
                  すべて1点にリセット
                </button>
              )}
            </div>

            {questionPoints.length === 0 ? (
              <div className="text-center py-8 text-[#707070]">
                <p>レイアウト情報が見つかりません</p>
                <p className="text-xs mt-2">先にレイアウト編集で問題枠を設定してください</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {questionPoints.map((q, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded"
                  >
                    <div className="flex items-center gap-3">
                      {q.majorNumber && (
                        <span className="text-xs text-[#707070]">大問{q.majorNumber}</span>
                      )}
                      <span className="text-sm font-medium text-[#e0e0e0]">
                        問{q.questionNumber}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={q.points}
                        onChange={(e) => handleUpdateQuestionPoint(index, parseFloat(e.target.value) || 0)}
                        className="w-20 px-2 py-1 border border-[#3a3a3a] rounded bg-[#252525] text-[#e0e0e0] text-sm text-right focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                      />
                      <span className="text-xs text-[#707070]">点</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3観点評価（オプション） */}
          <section className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#e0e0e0]">3観点評価（オプション）</h2>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={threePerspectives.enabled}
                  onChange={(e) =>
                    setThreePerspectives({ ...threePerspectives, enabled: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-[#3a3a3a] bg-[#1a1a1a] text-[#ff764d] focus:ring-[#ff764d] focus:ring-offset-0"
                />
                <span className="text-sm text-[#a0a0a0]">3観点評価を有効にする</span>
              </label>
            </div>

            {threePerspectives.enabled && (
              <div className="space-y-3">
                <div className="p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
                  <label className="block text-sm font-medium mb-2 text-[#a0a0a0]">
                    知識・技能
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={threePerspectives.knowledge}
                    onChange={(e) =>
                      setThreePerspectives({
                        ...threePerspectives,
                        knowledge: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#252525] text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                  />
                </div>

                <div className="p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
                  <label className="block text-sm font-medium mb-2 text-[#a0a0a0]">
                    思考・判断・表現
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={threePerspectives.thinking}
                    onChange={(e) =>
                      setThreePerspectives({
                        ...threePerspectives,
                        thinking: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#252525] text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                  />
                </div>

                <div className="p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
                  <label className="block text-sm font-medium mb-2 text-[#a0a0a0]">
                    主体的に学習に取り組む態度
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={threePerspectives.attitude}
                    onChange={(e) =>
                      setThreePerspectives({
                        ...threePerspectives,
                        attitude: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#252525] text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                  />
                </div>

                <div className="pt-2 border-t border-[#3a3a3a]">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-[#a0a0a0]">3観点合計</span>
                    <span className="text-lg font-semibold text-[#ff764d]">
                      {threePerspectivesTotal}点
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* アクションボタン */}
          <div className="flex items-center justify-between pt-4 border-t border-[#3a3a3a]">
            <Link
              href={`/scoring?imageId=${imageId}`}
              className="px-4 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#a0a0a0] rounded hover:bg-[#444444] transition-colors"
            >
              キャンセル
            </Link>
            <button
              onClick={handleSave}
              className="px-6 py-2 text-sm bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
            >
              設定を保存{questionPoints.length === 0 ? '（配点未設定）' : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TestSetupPage() {
  return (
    <AuthGuard>
      <TestSetupPageContent />
    </AuthGuard>
  );
}

