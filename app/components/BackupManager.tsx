'use client';

import { useState, useRef } from 'react';
import { useResultStore } from '@/app/store/resultStore';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { useLayoutTemplateStore } from '@/app/store/layoutTemplateStore';
import {
  createBackup,
  exportBackupAsJSON,
  exportBackupAsCSV,
  importBackupFromJSON,
  restoreBackup,
  AutoBackupManager,
  BackupData,
} from '@/app/lib/backup/backupManager';

export function BackupManager() {
  const { results, clearAll: clearResults, upsertResult } = useResultStore();
  const { templates, clearAll: clearTemplates, addTemplate } = useAnswerTemplateStore();
  const { templates: layoutTemplates, saveTemplate, deleteTemplate } = useLayoutTemplateStore();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(false);
  const [autoBackupInterval, setAutoBackupInterval] = useState(60);
  const autoBackupManagerRef = useRef<AutoBackupManager | null>(null);

  const handleExportJSON = () => {
    setIsExporting(true);
    try {
      const backup: BackupData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        results,
        templates,
        layoutTemplates: layoutTemplates as any, // Type assertion for compatibility
        metadata: {
          totalRecords: results.length,
          totalTemplates: templates.length,
          totalLayoutTemplates: layoutTemplates.length,
        },
      };

      const json = exportBackupAsJSON(backup);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      const h = String(now.getHours()).padStart(2, '0');
      const min = String(now.getMinutes()).padStart(2, '0');
      a.download = `backup_${y}${m}${d}_${h}${min}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export error:', error);
      alert('バックアップのエクスポートに失敗しました: ' + (error instanceof Error ? error.message : '不明なエラー'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCSV = () => {
    setIsExporting(true);
    try {
      const backup: BackupData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        results,
        templates: [],
        layoutTemplates: [],
        metadata: {
          totalRecords: results.length,
          totalTemplates: 0,
          totalLayoutTemplates: 0,
        },
      };

      const csv = exportBackupAsCSV(backup);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      const h = String(now.getHours()).padStart(2, '0');
      const min = String(now.getMinutes()).padStart(2, '0');
      a.download = `backup_results_${y}${m}${d}_${h}${min}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export error:', error);
      alert('CSVのエクスポートに失敗しました: ' + (error instanceof Error ? error.message : '不明なエラー'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const backup = importBackupFromJSON(text);

      if (!backup) {
        alert('バックアップファイルの読み込みに失敗しました。ファイル形式を確認してください。');
        return;
      }

      const confirmed = window.confirm(
        `バックアップを復元しますか？\n` +
        `- 結果: ${backup.results.length}件\n` +
        `- テンプレート: ${backup.templates.length}件\n` +
        `- レイアウトテンプレート: ${backup.layoutTemplates.length}件\n\n` +
        `既存のデータは上書きされます。`
      );

      if (!confirmed) return;

      const restoreResult = restoreBackup(backup, {
        onResults: (results) => {
          // 既存の結果をクリアしてから復元
          clearResults();
          results.forEach((r) => upsertResult(r));
        },
        onTemplates: (templates) => {
          // 既存のテンプレートをクリアしてから復元
          clearTemplates();
          templates.forEach((t) => addTemplate(t));
        },
        onLayoutTemplates: (layoutTemplates) => {
          // 既存のレイアウトテンプレートをクリアしてから復元
          layoutTemplates.forEach((lt) => {
            // 既存のテンプレートを削除（IDが異なる可能性があるため、名前で検索）
            const existing = layoutTemplates.find((t) => t.name === lt.name);
            if (existing) {
              deleteTemplate(existing.id);
            }
            saveTemplate(lt.name, lt.normalizedBoxes);
          });
        },
      });

      if (restoreResult.success) {
        alert(
          `バックアップを復元しました。\n` +
          `- 結果: ${restoreResult.restored.results}件\n` +
          `- テンプレート: ${restoreResult.restored.templates}件\n` +
          `- レイアウトテンプレート: ${restoreResult.restored.layoutTemplates}件`
        );
      } else {
        alert(
          `復元中にエラーが発生しました:\n${restoreResult.errors.join('\n')}\n\n` +
          `復元されたデータ:\n` +
          `- 結果: ${restoreResult.restored.results}件\n` +
          `- テンプレート: ${restoreResult.restored.templates}件\n` +
          `- レイアウトテンプレート: ${restoreResult.restored.layoutTemplates}件`
        );
      }
    } catch (error) {
      console.error('Import error:', error);
      alert('バックアップのインポートに失敗しました: ' + (error instanceof Error ? error.message : '不明なエラー'));
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleToggleAutoBackup = () => {
    if (autoBackupEnabled) {
      // 停止
      if (autoBackupManagerRef.current) {
        autoBackupManagerRef.current.stop();
      }
      setAutoBackupEnabled(false);
    } else {
      // 開始
      if (!autoBackupManagerRef.current) {
        autoBackupManagerRef.current = new AutoBackupManager(autoBackupInterval);
      }
      autoBackupManagerRef.current.start(
        (backup) => {
          // 自動バックアップをローカルストレージに保存
          try {
            const json = exportBackupAsJSON(backup);
            localStorage.setItem(`auto-backup-${backup.timestamp}`, json);
            
            // 古いバックアップを削除（最新10件のみ保持）
            const keys = Object.keys(localStorage)
              .filter((k) => k.startsWith('auto-backup-'))
              .sort()
              .reverse();
            if (keys.length > 10) {
              keys.slice(10).forEach((k) => localStorage.removeItem(k));
            }
          } catch (e) {
            console.error('Auto backup save error:', e);
          }
        },
        (error) => {
          console.error('Auto backup error:', error);
        }
      );
      setAutoBackupEnabled(true);
    }
  };

  return (
    <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4 space-y-4">
      <h3 className="text-sm font-semibold text-[#e0e0e0]">データバックアップ</h3>

      {/* エクスポート */}
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-[#a0a0a0]">バックアップをエクスポート</h4>
        <div className="flex gap-2">
          <button
            onClick={handleExportJSON}
            disabled={isExporting}
            className="flex-1 px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isExporting ? 'エクスポート中...' : 'JSON形式'}
          </button>
          <button
            onClick={handleExportCSV}
            disabled={isExporting || results.length === 0}
            className="flex-1 px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="結果データのみCSV形式でエクスポート"
          >
            CSV形式
          </button>
        </div>
      </div>

      {/* インポート */}
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-[#a0a0a0]">バックアップから復元</h4>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              handleImport(file);
            }
          }}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className="w-full px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isImporting ? 'インポート中...' : 'JSONファイルを選択'}
        </button>
      </div>

      {/* 自動バックアップ */}
      <div className="space-y-2 pt-2 border-t border-[#3a3a3a]">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-medium text-[#a0a0a0]">自動バックアップ</h4>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoBackupEnabled}
              onChange={handleToggleAutoBackup}
              className="w-3.5 h-3.5 accent-[#ff764d]"
            />
            <span className="text-[10px] text-[#a0a0a0]">有効</span>
          </label>
        </div>
        {autoBackupEnabled && (
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-[#707070]">間隔:</label>
            <input
              type="number"
              min="1"
              max="1440"
              value={autoBackupInterval}
              onChange={(e) => {
                const minutes = parseInt(e.target.value) || 60;
                setAutoBackupInterval(minutes);
                if (autoBackupManagerRef.current) {
                  autoBackupManagerRef.current.setInterval(minutes);
                }
              }}
              className="w-16 px-2 py-1 text-[10px] bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#ff764d]"
            />
            <span className="text-[10px] text-[#707070]">分</span>
          </div>
        )}
        <p className="text-[9px] text-[#707070]">
          自動バックアップは最新10件までローカルストレージに保存されます
        </p>
      </div>
    </div>
  );
}

