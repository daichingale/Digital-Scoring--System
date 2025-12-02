'use client';

import Link from 'next/link';
import { ImageUploader } from '@/app/components/ImageUploader';
import { ImageViewer } from '@/app/components/ImageViewer';
import { QuestionLayoutEditor } from '@/app/components/QuestionLayoutEditor';
import { ScoringMetaSidebar } from '@/app/components/ScoringMetaSidebar';
import { useScoringStore } from '@/app/store/scoringStore';
import { useShortcuts } from '@/app/hooks/useShortcuts';
import { AuthGuard } from '@/app/components/AuthGuard';
import { useState } from 'react';

function ScoringPageContent() {
  const { images, currentImageId, setCurrentImage, updateImage, removeImage } = useScoringStore();
  const { currentImage, currentIndex, totalImages } = useShortcuts();
  const [viewMode, setViewMode] = useState<'scoring' | 'layout'>('scoring');

  const handleDeleteImage = () => {
    if (!currentImageId) return;
    
    const confirmed = window.confirm(
      'この画像を削除しますか？\nこの操作は取り消せません。'
    );
    
    if (confirmed) {
      removeImage(currentImageId);
    }
  };

  const rotateAll = (delta: number) => {
    images.forEach((img) => {
      const current = img.rotation ?? 0;
      const next = (((current + delta) % 360) + 360) % 360;
      updateImage(img.id, { rotation: next });
    });
  };

  return (
    <div className="min-h-screen flex flex-col relative bg-slate-50/60 dark:bg-slate-900">
      {/* 上部ヘッダー */}
      <div className="border-b bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs md:text-sm text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-slate-100"
            >
              ← トップ
            </Link>
            <h1 className="text-lg md:text-xl font-bold">採点</h1>
            <span className="text-xs md:text-sm text-gray-600 dark:text-gray-400">
              {totalImages > 0 ? `${currentIndex + 1} / ${totalImages}` : '画像が未選択です'}
            </span>
          </div>
          <div className="flex gap-2 items-center">
            <button
              onClick={() => {
                if (currentIndex > 0) {
                  setCurrentImage(images[currentIndex - 1].id);
                }
              }}
              disabled={currentIndex <= 0 || totalImages === 0}
              className="px-3 md:px-4 py-1.5 border rounded text-xs md:text-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              前へ
            </button>
            <button
              onClick={() => {
                if (currentIndex < images.length - 1) {
                  setCurrentImage(images[currentIndex + 1].id);
                }
              }}
              disabled={totalImages === 0 || currentIndex >= images.length - 1}
              className="px-3 md:px-4 py-1.5 border rounded text-xs md:text-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              次へ
            </button>
            {images.length > 0 && (
              <>
                <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
                <button
                  type="button"
                  onClick={() => rotateAll(-90)}
                  className="px-2 py-1 border rounded text-[11px] md:text-xs"
                >
                  すべて左90°
                </button>
                <button
                  type="button"
                  onClick={() => rotateAll(90)}
                  className="px-2 py-1 border rounded text-[11px] md:text-xs"
                >
                  すべて右90°
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* メインエリア */}
      <div className="flex-1">
        <div className="max-w-6xl mx-auto flex flex-col gap-4 px-4 py-4">
          {/* 上部：画像アップロード */}
          <section className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                1. 画像をアップロード
              </h2>
              {currentImageId && (
                <button
                  type="button"
                  onClick={handleDeleteImage}
                  className="px-2 py-1 text-[10px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 border border-red-300 dark:border-red-700 rounded transition-colors"
                  title="現在の画像を削除"
                >
                  画像を削除
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              テスト用紙のスキャン画像や写真をここにドラッグ＆ドロップ、またはクリックして選択します。
            </p>
            <ImageUploader />
          </section>

          {/* 下部：採点用エディット画面 */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden flex flex-col">
            <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs md:text-sm">
                <span className="font-semibold text-slate-700 dark:text-slate-100">
                  2. 採点・レイアウト編集
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  自動採点＋手動調整
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setViewMode('scoring')}
                  className={`px-3 py-1 rounded text-xs md:text-sm ${
                    viewMode === 'scoring'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  採点モード
                </button>
                <button
                  onClick={() => setViewMode('layout')}
                  className={`px-3 py-1 rounded text-xs md:text-sm ${
                    viewMode === 'layout'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  レイアウト編集
                </button>
              </div>
            </div>

            <div className="mt-0">
              {totalImages === 0 || !currentImage ? (
                <div className="h-full flex items-center justify-center text-xs md:text-sm text-slate-500 dark:text-slate-400">
                  画像をアップロードすると、ここに採点用の画面が表示されます。
                </div>
              ) : viewMode === 'scoring' ? (
                <ImageViewer image={currentImage} />
              ) : (
                <div className="h-full overflow-auto p-4">
                  <QuestionLayoutEditor image={currentImage} />
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* スライド式メタ情報サイドバー */}
      <ScoringMetaSidebar />
    </div>
  );
}

export default function ScoringPage() {
  return (
    <AuthGuard>
      <ScoringPageContent />
    </AuthGuard>
  );
}

