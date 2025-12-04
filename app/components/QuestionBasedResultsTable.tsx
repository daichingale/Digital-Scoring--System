'use client';

import { useMemo } from 'react';
import { ResultRecord } from '@/app/store/resultStore';
import { ScoringResult } from '@/app/lib/scoring/autoScore';
import { calculateAverage, calculateDeviationValue, calculateStandardDeviation } from '@/app/lib/utils/statistics';

interface QuestionBasedResultsTableProps {
  results: ResultRecord[];
  testName?: string;
}

export function QuestionBasedResultsTable({ results, testName }: QuestionBasedResultsTableProps) {
  // テスト名でフィルタリング（指定されている場合）
  const filteredResults = useMemo(() => {
    if (!testName) return results;
    return results.filter(r => r.testName === testName);
  }, [results, testName]);

  // 問題ごとの詳細がある結果のみ抽出
  const resultsWithQuestions = useMemo(() => {
    return filteredResults.filter(r => r.questionResults && r.questionResults.length > 0);
  }, [filteredResults]);

  // 問題番号のリストを取得（全ての結果からユニークな問題番号を抽出）
  const questionList = useMemo(() => {
    const questionMap = new Map<string, { majorNumber?: number; questionNumber: number; maxPoints: number }>();
    
    resultsWithQuestions.forEach(result => {
      if (!result.questionResults) return;
      
      result.questionResults.forEach(q => {
        const key = q.majorNumber !== undefined 
          ? `${q.majorNumber}-${q.questionNumber}`
          : `0-${q.questionNumber}`;
        
        if (!questionMap.has(key)) {
          questionMap.set(key, {
            majorNumber: q.majorNumber,
            questionNumber: q.questionNumber,
            maxPoints: q.points,
          });
        } else {
          // 最大配点を更新
          const existing = questionMap.get(key)!;
          existing.maxPoints = Math.max(existing.maxPoints, q.points);
        }
      });
    });

    // 問題番号でソート
    return Array.from(questionMap.values()).sort((a, b) => {
      if (a.majorNumber !== undefined && b.majorNumber !== undefined) {
        if (a.majorNumber !== b.majorNumber) {
          return a.majorNumber - b.majorNumber;
        }
      }
      return a.questionNumber - b.questionNumber;
    });
  }, [resultsWithQuestions]);

  // 生徒番号でソート（小さい順）
  const sortedResults = useMemo(() => {
    return [...resultsWithQuestions].sort((a, b) => {
      const aClass = a.className || '';
      const bClass = b.className || '';
      if (aClass !== bClass) {
        return aClass.localeCompare(bClass, 'ja');
      }
      const aNum = a.studentNumber ?? 999999;
      const bNum = b.studentNumber ?? 999999;
      return aNum - bNum;
    });
  }, [resultsWithQuestions]);

  // 統計計算
  const statistics = useMemo(() => {
    if (resultsWithQuestions.length === 0) {
      return { average: 0, deviationValues: [] };
    }

    const scores = resultsWithQuestions.map(r => r.earnedPoints);
    const average = calculateAverage(scores);
    const standardDeviation = calculateStandardDeviation(scores);
    
    const deviationValues = scores.map(score => 
      calculateDeviationValue(score, average, standardDeviation)
    );

    return { average, deviationValues };
  }, [resultsWithQuestions]);

  // 問題ごとの得点を取得
  const getQuestionScore = (result: ResultRecord, question: { majorNumber?: number; questionNumber: number }): number | null => {
    if (!result.questionResults) return null;
    
    const questionResult = result.questionResults.find(q => 
      q.questionNumber === question.questionNumber &&
      (question.majorNumber === undefined ? q.majorNumber === undefined : q.majorNumber === question.majorNumber)
    );
    
    return questionResult ? questionResult.earnedPoints : null;
  };

  // 問題のラベルを生成
  const getQuestionLabel = (question: { majorNumber?: number; questionNumber: number }): string => {
    if (question.majorNumber !== undefined) {
      return `大問${question.majorNumber}-${question.questionNumber}`;
    }
    return `問${question.questionNumber}`;
  };

  if (resultsWithQuestions.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-[#707070]">
        問題ごとの詳細データがないため、表形式で表示できません。
      </div>
    );
  }

  return (
    <div className="overflow-auto">
      <table className="min-w-full text-xs">
        <thead className="bg-[#1a1a1a] text-[#a0a0a0] border-b border-[#3a3a3a] sticky top-0">
          <tr>
            <th className="px-3 py-2 text-left font-semibold sticky left-0 bg-[#1a1a1a] z-10 border-r border-[#3a3a3a]">
              クラス / 番号
            </th>
            <th className="px-3 py-2 text-left font-semibold sticky left-[120px] bg-[#1a1a1a] z-10 border-r border-[#3a3a3a]">
              氏名
            </th>
            {questionList.map((question, idx) => (
              <th
                key={`${question.majorNumber || 0}-${question.questionNumber}`}
                className="px-2 py-2 text-center font-semibold min-w-[60px]"
                title={getQuestionLabel(question)}
              >
                {getQuestionLabel(question)}
              </th>
            ))}
            <th className="px-3 py-2 text-right font-semibold border-l border-[#3a3a3a]">
              合計点
            </th>
            <th className="px-3 py-2 text-right font-semibold">
              偏差値
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedResults.map((result, rowIdx) => {
            const deviationValue = statistics.deviationValues[rowIdx];
            
            return (
              <tr
                key={result.id}
                className="border-t border-[#3a3a3a] hover:bg-[#2d2d2d] transition-colors"
              >
                <td className="px-3 py-2 sticky left-0 bg-[#252525] z-10 border-r border-[#3a3a3a]">
                  <div className="flex flex-col">
                    <span className="font-medium text-[#e0e0e0]">
                      {result.className || '-'}
                    </span>
                    <span className="text-[10px] text-[#707070]">
                      {result.studentNumber != null ? `${result.studentNumber}番` : '番号未設定'}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2 sticky left-[120px] bg-[#252525] z-10 border-r border-[#3a3a3a]">
                  <span className="text-[#a0a0a0]">
                    {result.studentName || '（未入力）'}
                  </span>
                </td>
                {questionList.map((question) => {
                  const score = getQuestionScore(result, question);
                  const questionResult = result.questionResults?.find(q =>
                    q.questionNumber === question.questionNumber &&
                    (question.majorNumber === undefined ? q.majorNumber === undefined : q.majorNumber === question.majorNumber)
                  );
                  const maxPoints = questionResult?.points || question.maxPoints;
                  
                  return (
                    <td
                      key={`${question.majorNumber || 0}-${question.questionNumber}`}
                      className="px-2 py-2 text-center"
                    >
                      {score !== null ? (
                        <div className="flex flex-col items-center">
                          <span className={`text-[#e0e0e0] ${score === maxPoints ? 'text-[#4ade80]' : score > 0 ? 'text-[#fbbf24]' : 'text-[#f87171]'}`}>
                            {score}
                          </span>
                          <span className="text-[9px] text-[#707070]">
                            /{maxPoints}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#707070]">-</span>
                      )}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-right border-l border-[#3a3a3a]">
                  <span className="font-semibold text-[#ff764d]">
                    {result.earnedPoints} / {result.totalPoints}
                  </span>
                </td>
                <td className="px-3 py-2 text-right">
                  <span className="text-[#e0e0e0]">
                    {deviationValue.toFixed(1)}
                  </span>
                </td>
              </tr>
            );
          })}
          {/* 平均行 */}
          <tr className="border-t-2 border-[#ff764d] bg-[#2d2d2d]">
            <td colSpan={2} className="px-3 py-2 text-right font-semibold text-[#e0e0e0] sticky left-0 bg-[#2d2d2d] border-r border-[#3a3a3a]">
              平均点
            </td>
            {questionList.map((question) => {
              const questionScores = sortedResults
                .map(r => getQuestionScore(r, question))
                .filter((s): s is number => s !== null);
              const avg = questionScores.length > 0 ? calculateAverage(questionScores) : 0;
              
              return (
                <td key={`${question.majorNumber || 0}-${question.questionNumber}`} className="px-2 py-2 text-center">
                  <span className="text-[#ff764d] font-semibold">
                    {avg.toFixed(1)}
                  </span>
                </td>
              );
            })}
            <td className="px-3 py-2 text-right border-l border-[#3a3a3a]">
              <span className="font-semibold text-[#ff764d]">
                {statistics.average.toFixed(1)}
              </span>
            </td>
            <td className="px-3 py-2 text-right">
              <span className="text-[#707070]">-</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}


