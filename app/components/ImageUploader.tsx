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
import { useRouter } from 'next/navigation';

interface ImageUploaderProps {
  isTemplate?: boolean; // 見本画像用のアップロードかどうか
}

export function ImageUploader({ isTemplate = false }: ImageUploaderProps = {}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isLoading, images } = useScoringStore();
  const { data: session } = useSession();
  const { addTemplate } = useAnswerTemplateStore();
  const router = useRouter();

  // ページ番号を指定してアップロードする関数
  const uploadWithPageNumber = async (files: File[], pageNumber?: number) => {
    const validatedFiles: File[] = [];
    const { images: existingImages } = useScoringStore.getState();
    const userId = (session?.user as any)?.id || null;
    
    // 重複チェック（ファイル名とサイズで判定）
    const duplicateFiles: string[] = [];
    
    for (const file of files) {
      // 既存の画像と重複チェック
      const isDuplicate = existingImages.some((existing) => {
        return existing.file.name === file.name && existing.file.size === file.size;
      });
      
      if (isDuplicate) {
        duplicateFiles.push(file.name);
        continue;
      }
      
      const validation = await validateAndProcessFile(file, userId);
      if (validation.success) {
        validatedFiles.push(file);
      } else {
        setError(validation.error || 'ファイルの検証に失敗しました');
        return;
      }
    }

    // 重複ファイルがある場合は警告
    if (duplicateFiles.length > 0) {
      const duplicateCount = duplicateFiles.length;
      const message =
        duplicateCount === 1
          ? `「${duplicateFiles[0]}」は既にアップロードされています。スキップしました。`
          : `${duplicateCount}個のファイルが既にアップロードされています。スキップしました。`;
      alert(message);
    }

    if (validatedFiles.length > 0) {
      // 見本画像の場合は、ページ番号を自動設定
      let currentPageNumber = pageNumber;
      if (isTemplate && !currentPageNumber) {
        // 見本画像の場合、既存の見本画像の最大ページ番号+1を設定
        const templateImages = images.filter((img) => img.isTemplate);
        const maxPageNumber = templateImages.reduce((max, img) => {
          return Math.max(max, img.pageNumber || 0);
        }, 0);
        currentPageNumber = maxPageNumber + 1;
      }
      
      // ユーザーIDを設定してから画像を追加
      const imagesWithUserId = await Promise.all(
        validatedFiles.map(async (file) => {
          const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          const url = URL.createObjectURL(file);
          return {
            id,
            file,
            url,
            rotation: 0,
            userId: userId || undefined,
            isTemplate: isTemplate,
            pageNumber: currentPageNumber,
          };
        })
      );
      // ストアに直接追加
      useScoringStore.setState((state) => {
        const newState = {
          images: [...state.images, ...imagesWithUserId],
          currentImageId: state.images.length === 0 ? imagesWithUserId[0]?.id || null : state.currentImageId,
          isLoading: false,
        };
        
        // 見本画像としてアップロードした場合、画像選択ページにリダイレクト
        if (isTemplate && typeof window !== 'undefined') {
          router.push('/template/select');
        }
        
        return newState;
      });
    } else if (duplicateFiles.length > 0) {
      // すべて重複だった場合
      if (isTemplate) {
        router.push('/template/select');
      } else {
        setError('すべてのファイルが既にアップロードされています。');
      }
    }
  };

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
        
        // PDFでテキスト抽出が不十分な場合、PythonバックエンドでのOCRが必要
        // （Google Cloud Vision APIはコストが高いため使用しない）
        if ((file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) &&
            (!parsed.text || parsed.text.length < 100 || !/問|解答|答え|答/i.test(parsed.text))) {
          console.log('[ImageUploader] Text extraction insufficient. Python backend OCR needed for image-based PDFs.');
          // Pythonバックエンドが起動していれば、そちらで処理される
          // ここでは警告のみ（解答が見つからない場合は後でエラーになる）
        }
        
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const template = buildTemplateFromParsedContent(baseName, parsed);
        addTemplate(template);
        alert(
          `テンプレート「${template.name}」を作成しました（${template.answers.length}問）。\n「解答テンプレート」ページから確認・編集できます。`,
        );
      } catch (e) {
        const msg =
          e instanceof Error
            ? e.message
            : 'テストファイルの処理に失敗しました';

        // 解答が見つからない系は「テンプレ自動生成だけ失敗」として扱う
        if (msg.includes('PDFから解答を自動で読み取ることができませんでした') || 
            msg.includes('解答が見つかりませんでした')) {
          // これは警告として扱い、コンソールエラーは出さない（アラートで通知済み）
          console.warn(`「${file.name}」から解答テンプレートを自動生成できませんでした:`, msg);
          
          // エラーメッセージに改行が含まれている場合はそのまま表示、そうでなければカスタムメッセージ
          if (msg.includes('\n\n')) {
            alert(msg);
          } else {
            alert(
              `「${file.name}」から自動で解答テンプレートを作成しようとしましたが、解答らしき部分が見つかりませんでした。\n\nPDF自体は採点用の画像として読み込まれていますので、\n「見本画像の枠編集」ページで手動で解答枠を作成して採点を進めてください。`,
            );
          }
        } else {
          console.error('Document processing error:', e);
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
    // 見本画像アップロードの場合は、Word/Excelファイルは処理しない（解答テンプレート生成をスキップ）
    const otherDocFiles = isTemplate 
      ? [] 
      : all.filter((file) => /\.(docx?|xlsx?|xls)$/i.test(file.name));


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
      // 生徒の解答用紙アップロード時は、ページ番号を選択してもらう
      if (!isTemplate) {
        const templateImages = images.filter((img) => img.isTemplate);
        const templatePageCount = templateImages.length;
        
        if (templatePageCount > 1) {
          // 複数ページの見本がある場合、どのページをアップロードするか選択
          const pageNumberStr = prompt(
            `見本画像は${templatePageCount}ページあります。\n\nアップロードする画像は何ページ目ですか？\n（1〜${templatePageCount}の数字を入力）`
          );
          
          if (!pageNumberStr) {
            // キャンセルされた場合
            setError(null);
            return;
          }
          
          const pageNumber = parseInt(pageNumberStr, 10);
          
          if (isNaN(pageNumber) || pageNumber < 1 || pageNumber > templatePageCount) {
            setError(`1〜${templatePageCount}の数字を入力してください。`);
            return;
          }
          
          // ページ番号を設定してアップロード
          await uploadWithPageNumber(allImageFiles, pageNumber);
          return;
        } else if (templatePageCount === 1) {
          // 1ページのみの場合は、自動的にページ1として設定
          await uploadWithPageNumber(allImageFiles, 1);
          return;
        }
      }
      
      const validatedFiles: File[] = [];
      const { images: existingImages, addImages, updateImage } = useScoringStore.getState();
      const userId = (session?.user as any)?.id || null;
      
      // 重複チェック（ファイル名とサイズで判定）
      const duplicateFiles: string[] = [];
      
      for (const file of allImageFiles) {
        // 既存の画像と重複チェック
        const isDuplicate = existingImages.some((existing) => {
          // ファイル名とサイズで判定（PDFから分割された画像は名前が異なる可能性があるため、サイズも考慮）
          return existing.file.name === file.name && existing.file.size === file.size;
        });
        
        if (isDuplicate) {
          duplicateFiles.push(file.name);
          continue;
        }
        
        const validation = await validateAndProcessFile(file, userId);
        if (validation.success) {
          validatedFiles.push(file);
        } else {
          setError(validation.error || 'ファイルの検証に失敗しました');
          return;
        }
      }

      // 重複ファイルがある場合は警告（ただし見本アップロード時は既存画像をそのまま使えるようにする）
      if (duplicateFiles.length > 0) {
        const duplicateCount = duplicateFiles.length;
        const message =
          duplicateCount === 1
            ? `「${duplicateFiles[0]}」は既にアップロードされています。スキップしました。`
            : `${duplicateCount}個のファイルが既にアップロードされています。スキップしました。`;
        alert(message);
      }

      if (validatedFiles.length > 0) {
        // 見本画像の場合は、ページ番号を自動設定
        let currentPageNumber: number | undefined = undefined;
        if (isTemplate) {
          // 見本画像の場合、既存の見本画像の最大ページ番号+1を設定
          const templateImages = images.filter((img) => img.isTemplate);
          const maxPageNumber = templateImages.reduce((max, img) => {
            return Math.max(max, img.pageNumber || 0);
          }, 0);
          currentPageNumber = maxPageNumber + 1;
        }
        
        // ユーザーIDを設定してから画像を追加
        const imagesWithUserId = await Promise.all(
          validatedFiles.map(async (file) => {
            const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const url = URL.createObjectURL(file);
            return {
              id,
              file,
              url,
              rotation: 0,
              userId: userId || undefined,
              isTemplate: isTemplate,
              pageNumber: currentPageNumber,
            };
          })
        );
        // ストアに直接追加
        useScoringStore.setState((state) => {
          const newState = {
            images: [...state.images, ...imagesWithUserId],
            currentImageId: state.images.length === 0 ? imagesWithUserId[0]?.id || null : state.currentImageId,
            isLoading: false,
          };
          
          // 見本画像としてアップロードした場合、画像選択ページにリダイレクト
          if (isTemplate && typeof window !== 'undefined') {
            // SPAナビゲーションでストアの状態を保ったまま遷移
            router.push('/template/select');
          }
          
          return newState;
        });
      } else if (duplicateFiles.length > 0) {
        // すべて重複だった場合
        // 既に同じ画像が読み込まれているケースなので、見本アップロード時は選択ページに誘導する
        if (isTemplate) {
          router.push('/template/select');
        } else {
          setError('すべてのファイルが既にアップロードされています。');
        }
      }
    }

    // Excel / Word / PDF は解答テンプレートとして処理（見本画像アップロード時はスキップ）
    if (!isTemplate) {
      const docsForTemplate = [...pdfFiles, ...otherDocFiles];
      if (docsForTemplate.length > 0) {
        await processDocuments(docsForTemplate);
      }
    }

    if (
      imageFiles.length === 0 &&
      pdfFiles.length === 0 &&
      (!isTemplate && otherDocFiles.length === 0)
    ) {
      setError(isTemplate 
        ? '画像またはPDFファイルを選択してください'
        : '画像またはPDF/Word/Excelファイルを選択してください');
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
      className={`border border-dashed rounded p-8 text-center transition-all cursor-pointer ${
        isDragging
          ? 'border-[#ff764d] bg-[#2d2d2d]'
          : 'border-[#3a3a3a] bg-[#252525] hover:border-[#4a4a4a] hover:bg-[#2d2d2d]'
      }`}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={() => fileInputRef.current?.click()}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={isTemplate ? ".pdf,image/*" : ".pdf,.doc,.docx,.xls,.xlsx,image/*"}
        onChange={handleFileInput}
        className="hidden"
      />
      <div className="space-y-3">
        <svg
          className="mx-auto h-8 w-8 md:h-10 md:w-10 text-[#707070]"
          stroke="currentColor"
          fill="none"
          viewBox="0 0 48 48"
        >
          <path
            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <p className="text-[10px] md:text-xs text-[#a0a0a0]">
          {isTemplate
            ? '見本画像（画像 / PDF）をドラッグ&ドロップするか、クリックして選択'
            : 'テスト用紙（画像 / PDF / Word / Excel）をドラッグ&ドロップするか、クリックして選択'}
        </p>
        {error && (
          <div className="bg-[#2d2d2d] border border-[#f87171] text-[#f87171] px-3 py-2 rounded text-[10px]">
            {error}
          </div>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
          disabled={isLoading}
          className="px-3 md:px-4 py-1.5 md:py-2 bg-[#ff764d] text-white text-[10px] md:text-xs rounded hover:bg-[#ff8c6b] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? '読み込み中...' : 'ファイルを選択'}
        </button>
        <p className="text-[9px] text-[#707070]">
          {isTemplate
            ? '対応形式: 画像（JPEG, PNG, WebP, GIF 最大10MB） / PDF'
            : '対応形式: 画像（JPEG, PNG, WebP, GIF 最大10MB） / PDF / Word (.doc, .docx) / Excel (.xls, .xlsx)'}
        </p>
        {!isTemplate && (
          <p className="text-[9px] text-[#707070]">
            画像はそのまま採点用に読み込まれ、PDF/Word/Excelは解答テンプレートとして自動登録されます。
          </p>
        )}
      </div>
    </div>
  );
}


