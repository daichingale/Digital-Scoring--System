'use client';

import { useState } from 'react';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { downloadExcelTemplate, loadTemplateFromExcel, downloadEmptyTemplate } from '@/app/lib/excel/templateGenerator';

export function ExcelTemplateManager() {
  const { templates, addTemplate, currentTemplateId, getCurrentTemplate } = useAnswerTemplateStore();
  const [isImporting, setIsImporting] = useState(false);

  const handleDownload = () => {
    const template = getCurrentTemplate();
    if (!template) {
      alert('テンプレートを選択してください');
      return;
    }
    downloadExcelTemplate(template);
  };

  const handleDownloadEmpty = () => {
    downloadEmptyTemplate();
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const template = await loadTemplateFromExcel(file);
      addTemplate(template);
      alert(`テンプレート「${template.name}」をインポートしました（${template.answers.length}問）`);
    } catch (error) {
      console.error('Import error:', error);
      alert(error instanceof Error ? error.message : 'Excelファイルの読み込みに失敗しました');
    } finally {
      setIsImporting(false);
      // ファイル入力をリセット
      e.target.value = '';
    }
  };

  const currentTemplate = getCurrentTemplate();

  return (
    <div className="space-y-4 border rounded-lg p-6">
      <h3 className="text-lg font-semibold">Excelテンプレート管理（Smarky形式）</h3>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Excel形式でテンプレートをダウンロード・編集・インポートできます。
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={handleDownloadEmpty}
          className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
        >
          空のテンプレートをダウンロード
        </button>

        <button
          onClick={handleDownload}
          disabled={!currentTemplate}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          現在のテンプレートをダウンロード
        </button>

        <label className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 text-center cursor-pointer">
          {isImporting ? '読み込み中...' : 'Excelをインポート'}
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImport}
            disabled={isImporting}
            className="hidden"
          />
        </label>
      </div>

      {currentTemplate && (
        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded">
          <p className="text-sm">
            <strong>選択中のテンプレート:</strong> {currentTemplate.name} ({currentTemplate.answers.length}問)
          </p>
        </div>
      )}

      <div className="mt-4 text-xs text-gray-500 dark:text-gray-400">
        <p><strong>Excel形式:</strong></p>
        <ul className="list-disc list-inside mt-1 space-y-1">
          <li>問題シート: 問題番号、大問番号、小問番号、問題文、解答、配点</li>
          <li>メタデータシート: テンプレート名、説明、問題数、満点</li>
          <li>Excelで編集後、インポートボタンで読み込めます</li>
        </ul>
      </div>
    </div>
  );
}


