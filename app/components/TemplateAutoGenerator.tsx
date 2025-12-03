'use client';

import { useState } from 'react';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { buildTemplateFromParsedContent, ParsedContent } from '@/app/lib/templates/fromParsedContent';

export function TemplateAutoGenerator() {
  const { addTemplate } = useAnswerTemplateStore();
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ParsedContent | null>(null);
  const [templateName, setTemplateName] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const processFile = async (file: File | null) => {
    if (!file) return;

    setIsProcessing(true);
    setResult(null);

    try {
      // 画像ファイルの場合はOCRを使用（クライアントサイド）
      if (file.type.startsWith('image/')) {
        // 画像の場合は採点ページでOCRを実行することを案内
        alert('画像ファイルの場合は、採点ページでOCRを実行してからテンプレートを作成してください。\nまたは、PDF/Word/Excel形式の解答用紙をアップロードしてください。');
        setIsProcessing(false);
        return;
      }

      // PDF/Word/Excelの場合はサーバーサイドで処理
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/parse-file', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'ファイルの読み込みに失敗しました');
      }

      const parsed = await response.json();
      setResult(parsed);
      
      // ファイル名からテンプレート名を自動設定
      if (!templateName) {
        const fileName = file.name.replace(/\.[^/.]+$/, '');
        setTemplateName(fileName);
      }
    } catch (error) {
      console.error('File parsing error:', error);
      alert(error instanceof Error ? error.message : 'ファイルの読み込みに失敗しました');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    await processFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    await processFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleGenerateTemplate = () => {
    if (!result || !templateName) {
      alert('ファイルをアップロードし、テンプレート名を入力してください');
      return;
    }

    try {
      const template = buildTemplateFromParsedContent(templateName, result);

      addTemplate(template);

      alert(`テンプレート「${templateName}」を作成しました（${template.answers.length}問）`);
      setResult(null);
      setTemplateName('');
    } catch (error) {
      console.error('Template generation error:', error);
      alert(
        error instanceof Error
          ? error.message
          : 'テンプレートの生成に失敗しました',
      );
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-[#e0e0e0]">テンプレート自動生成</h3>
      <p className="text-xs text-[#a0a0a0]">
        テストファイル（PDF、Word、Excel）をドラッグ＆ドロップするか、クリックで選択すると、
        問題と解答を自動抽出してテンプレートを作成します。
      </p>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium mb-1 text-[#e0e0e0]">テンプレート名</label>
          <input
            type="text"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[#e0e0e0] placeholder-[#707070] focus:outline-none focus:border-[#ff764d]"
            placeholder="例: 数学中間テスト"
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1 text-[#e0e0e0]">テストファイル</label>
          <div
            className={`mt-1 border-2 border-dashed rounded-lg p-6 text-center text-xs cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#ff764d] bg-[#2a1a1a]'
                : 'border-[#3a3a3a] bg-[#1a1a1a] hover:border-[#4a4a4a]'
            }`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => {
              const input = document.getElementById('template-file-input') as HTMLInputElement | null;
              input?.click();
            }}
          >
            <input
              id="template-file-input"
              type="file"
              accept=".pdf,.docx,.xlsx,.xls"
              onChange={handleFileUpload}
              disabled={isProcessing}
              className="hidden"
            />
            <p className="mb-1 text-[#e0e0e0]">
              {isDragging
                ? 'ここにドロップしてファイルを読み込み'
                : 'ここにファイルをドラッグ＆ドロップ、またはクリックして選択'}
            </p>
            <p className="text-[10px] text-[#707070]">
              対応形式: PDF, Word (.docx), Excel (.xlsx, .xls)
            </p>
          </div>
        </div>

        {isProcessing && (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#ff764d] mx-auto"></div>
            <p className="mt-2 text-xs text-[#a0a0a0]">処理中...</p>
          </div>
        )}

        {result && (
          <div className="border border-[#3a3a3a] rounded-lg p-4 space-y-4 bg-[#1a1a1a]">
            <div>
              <h4 className="text-sm font-semibold mb-2 text-[#e0e0e0]">抽出結果</h4>
              {result.questions && result.questions.length > 0 && (
                <p className="text-xs text-[#a0a0a0]">
                  問題数: {result.questions.length}問
                </p>
              )}
              {result.answers && result.answers.size > 0 && (
                <p className="text-xs text-[#a0a0a0]">
                  解答数: {result.answers.size}個
                </p>
              )}
            </div>

            <div className="max-h-48 overflow-y-auto border border-[#3a3a3a] rounded p-2 bg-[#252525]">
              <pre className="text-[10px] whitespace-pre-wrap text-[#a0a0a0]">{result.text.substring(0, 1000)}</pre>
            </div>

            <button
              onClick={handleGenerateTemplate}
              className="w-full px-4 py-2 bg-[#4ade80] text-white rounded hover:bg-[#5aee90] transition-colors text-sm font-medium"
            >
              テンプレートを作成
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

