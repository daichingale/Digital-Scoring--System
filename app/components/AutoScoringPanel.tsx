'use client';

import { useState, useEffect } from 'react';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { useScoringStore, ScoringImage } from '@/app/store/scoringStore';
import { useResultStore } from '@/app/store/resultStore';
import { autoScore, AutoScoreResult } from '@/app/lib/scoring/autoScore';

interface AutoScoringPanelProps {
  image: ScoringImage;
}

export function AutoScoringPanel({ image }: AutoScoringPanelProps) {
  const { getCurrentTemplate } = useAnswerTemplateStore();
  const { updateImage } = useScoringStore();
  const { upsertResult } = useResultStore();
  const [scoringResult, setScoringResult] = useState<AutoScoreResult | null>(null);
  const [isScoring, setIsScoring] = useState(false);
  const [strictMode, setStrictMode] = useState(false);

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
    });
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
      <div className="p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-900/20">
        <p className="text-yellow-800 dark:text-yellow-200">
          解答テンプレートが選択されていません。テンプレートを選択してください。
        </p>
      </div>
    );
  }

  if (!image.ocrResult) {
    return (
      <div className="p-4 border rounded-lg bg-gray-50 dark:bg-gray-800">
        <p className="text-gray-600 dark:text-gray-400">
          OCRを実行してから自動採点を行います。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">自動採点結果</h3>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={strictMode}
            onChange={(e) => setStrictMode(e.target.checked)}
            className="w-4 h-4"
          />
          <span className="text-sm">厳密モード</span>
        </label>
      </div>

      {isScoring ? (
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-2 text-sm text-gray-600">採点中...</p>
        </div>
      ) : scoringResult ? (
        <div className="space-y-4">
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">得点</p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                  {scoringResult.earnedPoints} / {scoringResult.totalPoints}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600 dark:text-gray-400">正答率</p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                  {scoringResult.percentage}%
                </p>
              </div>
            </div>
          </div>

          {scoringResult.errors.length > 0 && (
            <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded">
              <p className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                注意事項:
              </p>
              <ul className="text-sm text-yellow-700 dark:text-yellow-300 list-disc list-inside">
                {scoringResult.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="border rounded-lg overflow-hidden">
            <div className="bg-gray-100 dark:bg-gray-800 px-4 py-2 font-semibold text-sm">
              採点詳細
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900">
                  <tr>
                    <th className="px-4 py-2 text-left">問題</th>
                    <th className="px-4 py-2 text-left">正解</th>
                    <th className="px-4 py-2 text-left">解答</th>
                    <th className="px-4 py-2 text-center">判定</th>
                    <th className="px-4 py-2 text-center">信頼度</th>
                    <th className="px-4 py-2 text-right">得点</th>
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
                        className={`border-t ${
                          result.isCorrect
                            ? 'bg-green-50 dark:bg-green-900/20'
                            : 'bg-red-50 dark:bg-red-900/20'
                        }`}
                      >
                        <td className="px-4 py-2 font-medium">{questionLabel}</td>
                        <td className="px-4 py-2">{result.correctAnswer}</td>
                        <td className="px-4 py-2">{result.studentAnswer}</td>
                        <td className="px-4 py-2 text-center">
                          <button
                            type="button"
                            onClick={handleToggleCorrect}
                            className={`px-2 py-1 rounded text-xs font-semibold ${
                              result.isCorrect
                                ? 'bg-green-500 text-white'
                                : 'bg-red-500 text-white'
                            }`}
                          >
                            {result.isCorrect ? '○' : '×'}
                          </button>
                        </td>
                        <td className="px-4 py-2 text-center">
                          {result.confidence !== undefined && (
                            <div className="flex flex-col items-center gap-1">
                              <span
                                className={`text-xs font-medium ${
                                  result.confidence >= 0.9
                                    ? 'text-green-600 dark:text-green-400'
                                    : result.confidence >= 0.7
                                    ? 'text-yellow-600 dark:text-yellow-400'
                                    : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                {Math.round(result.confidence * 100)}%
                              </span>
                              {result.similarity !== undefined && result.similarity < result.confidence && (
                                <span className="text-[10px] text-gray-500 dark:text-gray-400">
                                  類似度: {Math.round(result.similarity * 100)}%
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <input
                            type="number"
                            min={0}
                            max={result.points}
                            value={result.earnedPoints}
                            onChange={(e) => handleChangeEarnedPoints(e.target.value)}
                            className="w-16 px-2 py-1 border rounded text-right mr-1"
                          />
                          <span className="text-xs text-gray-600 dark:text-gray-400">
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
        <div className="p-4 border rounded-lg bg-gray-50 dark:bg-gray-800">
          <p className="text-gray-600 dark:text-gray-400">採点結果がありません</p>
        </div>
      )}
    </div>
  );
}

