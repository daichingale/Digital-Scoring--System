'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { useScoringStore, ScoringImage } from '@/app/store/scoringStore';
import { useResultStore } from '@/app/store/resultStore';
import { notifyScoringComplete } from '@/app/lib/notifications/notificationManager';
import { autoScore, AutoScoreResult } from '@/app/lib/scoring/autoScore';

interface AutoScoringPanelProps {
  image: ScoringImage;
}

export function AutoScoringPanel({ image }: AutoScoringPanelProps) {
  const { data: session } = useSession();
  const { getCurrentTemplate } = useAnswerTemplateStore();
  const { updateImage } = useScoringStore();
  const { upsertResult } = useResultStore();
  const [scoringResult, setScoringResult] = useState<AutoScoreResult | null>(null);
  const [isScoring, setIsScoring] = useState(false);
  const [strictMode, setStrictMode] = useState(false);
  const userId = (session?.user as any)?.id || null;

  const template = getCurrentTemplate();

  useEffect(() => {
    if (image.ocrResult && template) {
      performAutoScoring();
    }
  }, [image.ocrResult, template, strictMode]);

  // 合計点を再計算してストアにも反映
  const recalcAndSave = (result: AutoScoreResult) => {
    const totalPoints = result.results.reduce((sum, r) => sum + r.points, 0);
    const earnedPoints = result.results.reduce((sum, r) => sum + r.earnedPoints, 0);
    const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 10000) / 100 : 0;

    const updated: AutoScoreResult = {
      ...result,
      totalPoints,
      earnedPoints,
      percentage,
    };

    setScoringResult(updated);

    // スコアと詳細を画像に保存
    updateImage(image.id, {
      score: earnedPoints,
      scoringDetails: {
        mode: 'auto+manual',
        result: updated,
      },
      notes: `採点結果: ${earnedPoints}/${totalPoints}点 (${percentage}%)`,
    });

    // 結果ストアにも保存
    const scoredAt = new Date().toISOString();
    const template = getCurrentTemplate();

    upsertResult({
      imageId: image.id,
      className: image.className,
      studentNumber: image.studentNumber,
      studentName: image.studentName,
      testName: image.testName,
      examDate: image.examDate,
      templateId: template?.id ?? null,
      totalPoints,
      earnedPoints,
      percentage,
      scoredAt,
      userId, // ユーザーIDを設定
    });

    // 採点完了通知（初回のみ）
    if (!image.score && earnedPoints > 0) {
      notifyScoringComplete(1, earnedPoints, totalPoints);
    }
  };

  const performAutoScoring = () => {
    if (!image.ocrResult || !template) return;

    setIsScoring(true);
    try {
      // レイアウト情報を取得（image.notesに保存されている）
      let layoutInfo = null;
      if (image.notes) {
        try {
          const parsed = JSON.parse(image.notes);
          if (parsed.layoutType === 'question-layout' && parsed.normalizedBoxes) {
            layoutInfo = parsed;
          }
        } catch (e) {
          // レイアウト情報のパースに失敗した場合は無視
        }
      }

      // OCR座標情報を取得（scoringDetailsに保存されている可能性がある）
      const ocrAnnotations = image.scoringDetails?.ocrAnnotations || null;

      const result = autoScore(
        image.ocrResult,
        template,
        strictMode,
        ocrAnnotations,
        layoutInfo
      );
      recalcAndSave(result);
    } catch (error) {
      console.error('Auto scoring error:', error);
      alert('自動採点中にエラーが発生しました');
    } finally {
      setIsScoring(false);
    }
  };

  if (!template) {
    return (
      <div className="p-3 border border-[#fbbf24] rounded bg-[#2d2d2d]">
        <p className="text-[10px] text-[#fbbf24]">
          解答テンプレートが選択されていません。テンプレートを選択してください。
        </p>
      </div>
    );
  }

  if (!image.ocrResult) {
    return (
      <div className="p-3 border border-[#3a3a3a] rounded bg-[#252525]">
        <p className="text-[10px] text-[#707070]">
          OCRを実行してから自動採点を行います。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#e0e0e0]">自動採点結果</h3>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={strictMode}
            onChange={(e) => setStrictMode(e.target.checked)}
            className="w-3 h-3 accent-[#ff764d]"
          />
          <span className="text-[10px] text-[#a0a0a0]">厳密モード</span>
        </label>
      </div>

      {isScoring ? (
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#ff764d] mx-auto"></div>
          <p className="mt-2 text-[10px] text-[#a0a0a0]">採点中...</p>
        </div>
      ) : scoringResult ? (
        <div className="space-y-3">
          <div className="p-3 bg-[#2d2d2d] border border-[#3a3a3a] rounded">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-[#707070] mb-0.5">得点</p>
                <p className="text-2xl font-bold text-[#ff764d]">
                  {scoringResult.earnedPoints} / {scoringResult.totalPoints}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[9px] text-[#707070] mb-0.5">正答率</p>
                <p className="text-2xl font-bold text-[#ff764d]">
                  {scoringResult.percentage}%
                </p>
              </div>
            </div>
          </div>

          {scoringResult.errors.length > 0 && (
            <div className="p-2 bg-[#2d2d2d] border border-[#fbbf24] rounded">
              <p className="text-[10px] font-semibold text-[#fbbf24] mb-1">
                注意事項:
              </p>
              <ul className="text-[9px] text-[#fbbf24] list-disc list-inside">
                {scoringResult.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="border border-[#3a3a3a] rounded overflow-hidden">
            <div className="bg-[#2d2d2d] px-3 py-1.5 font-semibold text-[10px] text-[#e0e0e0] border-b border-[#3a3a3a]">
              採点詳細
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-[10px]">
                <thead className="bg-[#1a1a1a]">
                  <tr>
                    <th className="px-2 py-1.5 text-left text-[#a0a0a0] font-semibold">問題</th>
                    <th className="px-2 py-1.5 text-left text-[#a0a0a0] font-semibold">正解</th>
                    <th className="px-2 py-1.5 text-left text-[#a0a0a0] font-semibold">解答</th>
                    <th className="px-2 py-1.5 text-center text-[#a0a0a0] font-semibold">判定</th>
                    <th className="px-2 py-1.5 text-center text-[#a0a0a0] font-semibold">信頼度</th>
                    <th className="px-2 py-1.5 text-right text-[#a0a0a0] font-semibold">得点</th>
                  </tr>
                </thead>
                <tbody>
                  {scoringResult.results.map((result, index) => {
                    const questionLabel =
                      result.majorNumber !== undefined
                        ? `大問${result.majorNumber} (${result.questionNumber})`
                        : `問${result.questionNumber}`;

                    const handleToggleCorrect = () => {
                      if (!scoringResult) return;
                      const updatedResults = scoringResult.results.map((r, i) => {
                        if (i !== index) return r;
                        const isCorrect = !r.isCorrect;
                        return {
                          ...r,
                          isCorrect,
                          earnedPoints: isCorrect ? r.points : 0,
                        };
                      });
                      recalcAndSave({ ...scoringResult, results: updatedResults });
                    };

                    const handleChangeEarnedPoints = (value: string) => {
                      if (!scoringResult) return;
                      const raw = Number(value);
                      const newPoints = isNaN(raw) ? 0 : Math.max(0, Math.min(raw, result.points));
                      const updatedResults = scoringResult.results.map((r, i) => {
                        if (i !== index) return r;
                        return {
                          ...r,
                          earnedPoints: newPoints,
                          isCorrect: newPoints >= r.points, // 満点なら○扱い
                        };
                      });
                      recalcAndSave({ ...scoringResult, results: updatedResults });
                    };

                    return (
                      <tr
                        key={`${result.majorNumber || 0}-${result.questionNumber}-${index}`}
                        className={`border-t border-[#3a3a3a] ${
                          result.isCorrect
                            ? 'bg-[#1a2a1a]'
                            : 'bg-[#2a1a1a]'
                        }`}
                      >
                        <td className="px-2 py-1.5 font-medium text-[#e0e0e0]">{questionLabel}</td>
                        <td className="px-2 py-1.5 text-[#a0a0a0]">{result.correctAnswer}</td>
                        <td className="px-2 py-1.5 text-[#a0a0a0]">{result.studentAnswer}</td>
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={handleToggleCorrect}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-semibold transition-colors ${
                              result.isCorrect
                                ? 'bg-[#4ade80] text-white hover:bg-[#5ae890]'
                                : 'bg-[#f87171] text-white hover:bg-[#ff8181]'
                            }`}
                          >
                            {result.isCorrect ? '○' : '×'}
                          </button>
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          {result.confidence !== undefined && (
                            <div className="flex flex-col items-center gap-0.5">
                              <span
                                className={`text-[9px] font-medium ${
                                  result.confidence >= 0.9
                                    ? 'text-[#4ade80]'
                                    : result.confidence >= 0.7
                                    ? 'text-[#fbbf24]'
                                    : 'text-[#f87171]'
                                }`}
                              >
                                {Math.round(result.confidence * 100)}%
                              </span>
                              {result.similarity !== undefined && result.similarity < result.confidence && (
                                <span className="text-[8px] text-[#707070]">
                                  類似度: {Math.round(result.similarity * 100)}%
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <input
                            type="number"
                            min={0}
                            max={result.points}
                            value={result.earnedPoints}
                            onChange={(e) => handleChangeEarnedPoints(e.target.value)}
                            className="w-12 px-1.5 py-0.5 border border-[#3a3a3a] rounded text-[9px] text-right bg-[#1a1a1a] text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                          />
                          <span className="text-[9px] text-[#707070] ml-1">
                            / {result.points}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3 border border-[#3a3a3a] rounded bg-[#252525]">
          <p className="text-[10px] text-[#707070]">採点結果がありません</p>
        </div>
      )}
    </div>
  );
}

