'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { ImageUploader } from '@/app/components/ImageUploader';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import { AuthGuard } from '@/app/components/AuthGuard';

function StudentUploadPageContent() {
  const router = useRouter();
  const { images } = useScoringStore();
  const templateImages = images.filter((img) => img.isTemplate);
  const studentImages = images.filter((img) => !img.isTemplate);
  const templatePageCount = templateImages.length;

  useEffect(() => {
    // 見本画像が設定されていない場合、見本画像選択ページにリダイレクト
    if (templateImages.length === 0) {
      router.push('/template/select');
      return;
    }
  }, [templateImages.length, router]);

  if (templateImages.length === 0) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-lg text-[#707070]">見本画像が設定されていません</p>
          <p className="text-sm text-[#707070]">
            先に見本画像を設定してください
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#1a1a1a]">
      <WorkflowHeader />
      {/* ヘッダー */}
      <div className="sticky top-[48px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-2 md:px-4 py-2.5 flex items-center justify-between gap-2 md:gap-4 flex-wrap">
          <div className="flex items-center gap-2 md:gap-4 flex-wrap">
            <button
              onClick={() => router.push('/template')}
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors cursor-pointer"
            >
              ← 枠編集に戻る
            </button>
            <h1 className="text-base font-semibold text-[#e0e0e0]">生徒解答のアップロード</h1>
            <span className="text-xs text-[#707070]">
              {studentImages.length}枚アップロード済み
            </span>
          </div>
        </div>
      </div>

      {/* メインコンテンツ */}
      <div className="flex-1 flex flex-col overflow-auto">
        <div className="max-w-4xl mx-auto w-full px-3 md:px-6 py-4 md:py-8 space-y-4 md:space-y-6">
          {/* 説明 */}
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-[#e0e0e0]">生徒の解答用紙をアップロード</h2>
            <p className="text-sm text-[#707070]">
              {templatePageCount > 1
                ? `見本画像が${templatePageCount}ページあります。同じページ番号の解答用紙をまとめてアップロードしてください。`
                : '生徒の解答用紙をアップロードしてください。'}
            </p>
          </div>

          {/* アップローダー */}
          <div className="bg-[#252525] border border-[#3a3a3a] rounded-lg p-6">
            <ImageUploader isTemplate={false} />
          </div>

          {/* アップロード済み画像の一覧 */}
          {studentImages.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#e0e0e0]">
                  アップロード済み ({studentImages.length}枚)
                </h3>
                {templatePageCount > 1 && (
                  <div className="text-xs text-[#707070]">
                    ページ番号ごとにアップロードしてください
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
                {studentImages.map((img) => (
                  <div
                    key={img.id}
                    className="bg-[#252525] border border-[#3a3a3a] rounded p-2 space-y-1"
                  >
                    <div className="aspect-video bg-[#1a1a1a] rounded overflow-hidden">
                      <img
                        src={img.url}
                        alt={img.file.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="text-xs text-[#a0a0a0] truncate">{img.file.name}</p>
                    {img.pageNumber !== undefined && (
                      <p className="text-xs text-[#707070]">ページ: {img.pageNumber}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 次のステップへ */}
          {studentImages.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-4 border-t border-[#3a3a3a]">
              <button
                onClick={() => router.push('/template')}
                className="px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#a0a0a0] rounded hover:bg-[#444444] hover:text-[#e0e0e0] transition-colors"
              >
                ← 枠編集に戻る
              </button>
              <button
                onClick={() => router.push('/position-adjust')}
                className="px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors font-medium"
              >
                位置合わせへ進む →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function StudentUploadPage() {
  return (
    <AuthGuard>
      <StudentUploadPageContent />
    </AuthGuard>
  );
}

