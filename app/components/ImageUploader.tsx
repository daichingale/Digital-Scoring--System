'use client';

import { useRef, useState } from 'react';
import { useScoringStore } from '@/app/store/scoringStore';
import { validateAndProcessFile } from '@/app/lib/security/fileUpload';
import { useSession } from 'next-auth/react';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import {
  buildTemplateFromParsedContent,
  ParsedContent,
} from '@/app/lib/templates/fromParsedContent';
import { splitPdfToImages } from '@/app/lib/pdf/splitToImages';

export function ImageUploader() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { addImages, isLoading } = useScoringStore();
  const { data: session } = useSession();
  const { addTemplate } = useAnswerTemplateStore();

  const processDocuments = async (docs: File[]) => {
    for (const file of docs) {
      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/parse-file', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'ファイルの読み込みに失敗しました');
        }

        const parsed = (await res.json()) as ParsedContent;
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const template = buildTemplateFromParsedContent(baseName, parsed);
        addTemplate(template);
        alert(
          `テンプレート「${template.name}」を作成しました（${template.answers.length}問）。\n「解答テンプレート」ページから確認・編集できます。`,
        );
      } catch (e) {
        console.error('Document processing error:', e);
        const msg =
          e instanceof Error
            ? e.message
            : 'テストファイルの処理に失敗しました';

        // 解答が見つからない系は「テンプレ自動生成だけ失敗」として扱う
        if (msg.includes('解答が見つかりませんでした')) {
          alert(
            `「${file.name}」から自動で解答テンプレートを作成しようとしましたが、解答らしき部分が見つかりませんでした。\n\nPDF自体は採点用の画像として読み込まれている場合がありますので、採点画面の画像一覧を確認してください。`,
          );
        } else {
          setError(msg);
        }
      }
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setError(null);

    const all = Array.from(files);
    const imageFiles = all.filter((file) => file.type.startsWith('image/'));
    const pdfFiles = all.filter((file) => /\.pdf$/i.test(file.name));
    const otherDocFiles = all.filter((file) =>
      /\.(docx?|xlsx?|xls)$/i.test(file.name),
    );

    const userId = (session?.user as any)?.id || 'anonymous';

    // PDF → ページごとの画像に変換
    let pdfImageFiles: File[] = [];
    if (pdfFiles.length > 0) {
      try {
        for (const pdf of pdfFiles) {
          const imagesFromPdf = await splitPdfToImages(pdf);
          pdfImageFiles = pdfImageFiles.concat(imagesFromPdf);
        }
      } catch (e) {
        console.error('PDF split error:', e);
        setError(
          e instanceof Error
            ? e.message
            : 'PDFのページ分割中にエラーが発生しました',
        );
      }
    }

    const allImageFiles = [...imageFiles, ...pdfImageFiles];

    // 画像ファイルの処理（採点用）
    if (allImageFiles.length > 0) {
      const userId = (session?.user as any)?.id || 'anonymous';
      const validatedFiles: File[] = [];

      for (const file of allImageFiles) {
        const validation = await validateAndProcessFile(file, userId);
        if (validation.success) {
          validatedFiles.push(file);
        } else {
          setError(validation.error || 'ファイルの検証に失敗しました');
          return;
        }
      }

      if (validatedFiles.length > 0) {
        await addImages(validatedFiles);
      }
    }

    // Excel / Word / PDF は解答テンプレートとして処理
    const docsForTemplate = [...pdfFiles, ...otherDocFiles];
    if (docsForTemplate.length > 0) {
      await processDocuments(docsForTemplate);
    }

    if (
      imageFiles.length === 0 &&
      pdfFiles.length === 0 &&
      otherDocFiles.length === 0
    ) {
      setError('画像またはPDF/Word/Excelファイルを選択してください');
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    await handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await handleFiles(e.target.files);
  };

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
        isDragging
          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
          : 'border-gray-300 dark:border-gray-700'
      }`}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.xls,.xlsx,image/*"
        onChange={handleFileInput}
        className="hidden"
      />
      <div className="space-y-4">
        <p className="text-lg font-medium">
          テスト用紙（画像 / PDF / Word / Excel）をドラッグ&ドロップするか、クリックして選択
        </p>
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded">
            {error}
          </div>
        )}
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading}
          className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? '読み込み中...' : 'ファイルを選択'}
        </button>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          対応形式: 画像（JPEG, PNG, WebP, GIF 最大10MB） / PDF / Word (.doc, .docx) / Excel (.xls, .xlsx)
        </p>
        <p className="text-xs text-gray-400 dark:text-gray-500">
          画像はそのまま採点用に読み込まれ、PDF/Word/Excelは解答テンプレートとして自動登録されます。
        </p>
      </div>
    </div>
  );
}


