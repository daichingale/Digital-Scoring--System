'use client';

import { useState, useEffect } from 'react';
import { useResultStore } from '@/app/store/resultStore';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { useLayoutTemplateStore } from '@/app/store/layoutTemplateStore';
import { useScoringStore } from '@/app/store/scoringStore';
import {
  validateResultRecord,
  validateAnswerTemplate,
  validateLayoutTemplate,
  validateScoringImage,
  repairResultRecord,
  repairAnswerTemplate,
  repairLayoutTemplate,
  repairScoringImage,
  validateAllStores,
  IntegrityCheckResult,
} from '@/app/lib/validation/dataIntegrity';

export function DataIntegrityChecker() {
  const { results } = useResultStore();
  const { templates } = useAnswerTemplateStore();
  const { templates: layoutTemplates } = useLayoutTemplateStore();
  const { images } = useScoringStore();
  const [isChecking, setIsChecking] = useState(false);
  const [checkResults, setCheckResults] = useState<{
    results: IntegrityCheckResult[];
    templates: IntegrityCheckResult[];
    layoutTemplates: IntegrityCheckResult[];
    images: IntegrityCheckResult[];
    crossReferences: IntegrityCheckResult;
  } | null>(null);
  const [isRepairing, setIsRepairing] = useState(false);

  const runCheck = () => {
    setIsChecking(true);
    
    try {
      // すべてのストアデータの整合性チェック
      const allChecks = validateAllStores(results, templates, layoutTemplates, images);
      
      setCheckResults(allChecks);
    } catch (error) {
      console.error('Integrity check error:', error);
      alert('整合性チェック中にエラーが発生しました: ' + (error instanceof Error ? error.message : '不明なエラー'));
    } finally {
      setIsChecking(false);
    }
  };

  const runRepair = () => {
    if (!checkResults) return;
    
    setIsRepairing(true);
    
    try {
      const { results: resultStore, upsertResult } = useResultStore.getState();
      const { templates: templateStore, updateTemplate } = useAnswerTemplateStore.getState();
      const { templates: layoutTemplateStore, saveTemplate, deleteTemplate } = useLayoutTemplateStore.getState();
      const { images: imageStore, updateImage } = useScoringStore.getState();

      let repairedCount = 0;
      let failedCount = 0;

      // 結果の修復
      checkResults.results.forEach((check, index) => {
        if (!check.isValid) {
          const original = resultStore[index];
          const repaired = repairResultRecord(original);
          if (repaired) {
            upsertResult(repaired);
            repairedCount++;
          } else {
            failedCount++;
          }
        }
      });

      // テンプレートの修復
      checkResults.templates.forEach((check, index) => {
        if (!check.isValid) {
          const original = templateStore[index];
          const repaired = repairAnswerTemplate(original);
          if (repaired) {
            updateTemplate(original.id, repaired);
            repairedCount++;
          } else {
            failedCount++;
          }
        }
      });

      // レイアウトテンプレートの修復
      checkResults.layoutTemplates.forEach((check, index) => {
        if (!check.isValid) {
          const original = layoutTemplateStore[index];
          const repaired = repairLayoutTemplate(original);
          if (repaired) {
            deleteTemplate(original.id);
            saveTemplate(repaired.name, repaired.normalizedBoxes);
            repairedCount++;
          } else {
            failedCount++;
          }
        }
      });

      // 画像の修復
      checkResults.images.forEach((check, index) => {
        if (!check.isValid) {
          const original = imageStore[index];
          const repaired = repairScoringImage(original);
          if (repaired) {
            updateImage(original.id, repaired);
            repairedCount++;
          } else {
            failedCount++;
          }
        }
      });

      const message = failedCount > 0
        ? `${repairedCount}件のデータを修復しました。${failedCount}件のデータは修復できませんでした。`
        : `${repairedCount}件のデータを修復しました。`;
      alert(message);
      
      // チェックを再実行
      setTimeout(() => {
        runCheck();
      }, 500);
    } catch (error) {
      console.error('Repair error:', error);
      alert('修復中にエラーが発生しました: ' + (error instanceof Error ? error.message : '不明なエラー'));
    } finally {
      setIsRepairing(false);
    }
  };

  const totalErrors = checkResults
    ? checkResults.results.filter((r) => !r.isValid).length +
      checkResults.templates.filter((t) => !t.isValid).length +
      checkResults.layoutTemplates.filter((l) => !l.isValid).length +
      checkResults.images.filter((i) => !i.isValid).length +
      (checkResults.crossReferences.isValid ? 0 : 1)
    : 0;

  const totalWarnings = checkResults
    ? checkResults.results.reduce((sum, r) => sum + r.warnings.length, 0) +
      checkResults.templates.reduce((sum, t) => sum + t.warnings.length, 0) +
      checkResults.layoutTemplates.reduce((sum, l) => sum + l.warnings.length, 0) +
      checkResults.images.reduce((sum, i) => sum + i.warnings.length, 0) +
      checkResults.crossReferences.warnings.length
    : 0;

  return (
    <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#e0e0e0]">データ整合性チェック</h3>
        <button
          onClick={runCheck}
          disabled={isChecking}
          className="px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isChecking ? 'チェック中...' : 'チェック実行'}
        </button>
      </div>

      {checkResults && (
        <div className="space-y-3">
          <div className="flex items-center gap-4 text-xs">
            <span className={`font-semibold ${totalErrors > 0 ? 'text-[#f87171]' : 'text-[#4ade80]'}`}>
              エラー: {totalErrors}件
            </span>
            <span className={`font-semibold ${totalWarnings > 0 ? 'text-[#fbbf24]' : 'text-[#4ade80]'}`}>
              警告: {totalWarnings}件
            </span>
          </div>

          {totalErrors > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#a0a0a0]">修復が必要なデータが見つかりました</span>
                <button
                  onClick={runRepair}
                  disabled={isRepairing}
                  className="px-3 py-1.5 text-xs bg-[#4ade80] text-white rounded hover:bg-[#5ee87f] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isRepairing ? '修復中...' : '自動修復'}
                </button>
              </div>
            </div>
          )}

          {/* クロスリファレンスエラー */}
          {checkResults.crossReferences && (!checkResults.crossReferences.isValid || checkResults.crossReferences.warnings.length > 0) && (
            <div className="p-3 bg-[#1a1a1a] rounded border border-[#3a3a3a]">
              <p className="font-semibold text-[#f87171] mb-2">クロスリファレンスエラー</p>
              {checkResults.crossReferences.errors.map((err, i) => (
                <p key={i} className="text-[#f87171] text-[10px] mb-1">- {err.message}</p>
              ))}
              {checkResults.crossReferences.warnings.map((warn, i) => (
                <p key={i} className="text-[#fbbf24] text-[10px] mb-1">- {warn.message}</p>
              ))}
            </div>
          )}

          {/* 詳細表示 */}
          <details className="text-xs">
            <summary className="cursor-pointer text-[#a0a0a0] hover:text-[#e0e0e0]">
              詳細を表示
            </summary>
            <div className="mt-2 space-y-2 max-h-64 overflow-y-auto">
              {checkResults.results.map((check, index) => (
                !check.isValid && (
                  <div key={`result-${index}`} className="p-2 bg-[#1a1a1a] rounded border border-[#3a3a3a]">
                    <p className="font-semibold text-[#f87171]">結果 #{index + 1}</p>
                    {check.errors.map((err, i) => (
                      <p key={i} className="text-[#f87171] text-[10px]">- {err.message}</p>
                    ))}
                    {check.warnings.map((warn, i) => (
                      <p key={i} className="text-[#fbbf24] text-[10px]">- {warn.message}</p>
                    ))}
                  </div>
                )
              ))}
              {checkResults.templates.map((check, index) => (
                !check.isValid && (
                  <div key={`template-${index}`} className="p-2 bg-[#1a1a1a] rounded border border-[#3a3a3a]">
                    <p className="font-semibold text-[#f87171]">テンプレート #{index + 1}</p>
                    {check.errors.map((err, i) => (
                      <p key={i} className="text-[#f87171] text-[10px]">- {err.message}</p>
                    ))}
                    {check.warnings.map((warn, i) => (
                      <p key={i} className="text-[#fbbf24] text-[10px]">- {warn.message}</p>
                    ))}
                  </div>
                )
              ))}
              {checkResults.layoutTemplates.map((check, index) => (
                !check.isValid && (
                  <div key={`layout-${index}`} className="p-2 bg-[#1a1a1a] rounded border border-[#3a3a3a]">
                    <p className="font-semibold text-[#f87171]">レイアウトテンプレート #{index + 1}</p>
                    {check.errors.map((err, i) => (
                      <p key={i} className="text-[#f87171] text-[10px]">- {err.message}</p>
                    ))}
                    {check.warnings.map((warn, i) => (
                      <p key={i} className="text-[#fbbf24] text-[10px]">- {warn.message}</p>
                    ))}
                  </div>
                )
              ))}
              {checkResults.images.map((check, index) => (
                !check.isValid && (
                  <div key={`image-${index}`} className="p-2 bg-[#1a1a1a] rounded border border-[#3a3a3a]">
                    <p className="font-semibold text-[#f87171]">画像 #{index + 1}</p>
                    {check.errors.map((err, i) => (
                      <p key={i} className="text-[#f87171] text-[10px]">- {err.message}</p>
                    ))}
                    {check.warnings.map((warn, i) => (
                      <p key={i} className="text-[#fbbf24] text-[10px]">- {warn.message}</p>
                    ))}
                  </div>
                )
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}


