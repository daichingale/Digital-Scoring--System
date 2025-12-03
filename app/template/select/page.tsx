'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { AuthGuard } from '@/app/components/AuthGuard';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import Link from 'next/link';
import { adjustImageBrightnessContrast, applyImageAdjustment } from '@/app/lib/image/adjustment';
import { ImageUploader } from '@/app/components/ImageUploader';

function TemplateSelectPageContent() {
  const router = useRouter();
  const { images, updateImage, removeImage, clearAll } = useScoringStore();
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [brightness, setBrightness] = useState(0); // -100 ～ 100
  const [contrast, setContrast] = useState(0); // -100 ～ 100
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // 全画像を表示（見本フラグで可視化）
  const allImages = images;
  const templateImages = images.filter((img) => img.isTemplate);

  useEffect(() => {
    // 見本画像が既に設定されている場合、それらを自動選択
    if (templateImages.length > 0) {
      setSelectedImageIds(new Set(templateImages.map((img) => img.id)));
    } else if (allImages.length === 1) {
      // 見本が未設定で画像が1枚だけの場合、自動選択
      setSelectedImageIds(new Set([allImages[0].id]));
    }
  }, [templateImages.length, allImages.length]);

  // 画像の選択/選択解除
  const toggleImageSelection = (imageId: string) => {
    setSelectedImageIds((prev) => {
      const next = new Set(prev);
      if (next.has(imageId)) {
        next.delete(imageId);
      } else {
        next.add(imageId);
      }
      return next;
    });
  };

  // 画像の個別回転
  const rotateImage = (imageId: string, delta: number) => {
    const image = images.find((img) => img.id === imageId);
    if (image) {
      const current = image.rotation ?? 0;
      const next = (((current + delta) % 360) + 360) % 360;
      updateImage(imageId, { rotation: next });
    }
  };

  // 全画像の一括回転
  const rotateAll = (delta: number) => {
    allImages.forEach((img) => {
      const current = img.rotation ?? 0;
      const next = (((current + delta) % 360) + 360) % 360;
      updateImage(img.id, { rotation: next });
    });
  };

  // 選択していない画像を一括削除
  const handleDeleteUnselected = () => {
    const unselectedImages = allImages.filter((img) => !selectedImageIds.has(img.id));
    if (unselectedImages.length === 0) {
      alert('削除する画像がありません');
      return;
    }

    const count = unselectedImages.length;
    const fileNames = unselectedImages.map((img) => img.file.name).join('\n・');
    
    if (
      confirm(
        `選択していない ${count} 枚の画像を削除しますか？\n\n削除される画像:\n・${fileNames}\n\nこの操作は取り消せません。`
      )
    ) {
      unselectedImages.forEach((img) => {
        removeImage(img.id);
      });
      // 編集中の画像が削除された場合、編集モードを終了
      if (editingImageId && !selectedImageIds.has(editingImageId)) {
        setEditingImageId(null);
        setPreviewUrl(null);
      }
    }
  };

  // 画像削除
  const handleDeleteImage = (imageId: string) => {
    const image = images.find((img) => img.id === imageId);
    if (!image) return;

    if (confirm(`「${image.file.name}」を削除しますか？\nこの操作は取り消せません。`)) {
      removeImage(imageId);
      setSelectedImageIds((prev) => {
        const next = new Set(prev);
        next.delete(imageId);
        return next;
      });
      if (editingImageId === imageId) {
        setEditingImageId(null);
        setPreviewUrl(null);
      }
    }
  };

  // 画像編集モード開始
  const startEditing = (imageId: string) => {
    const image = images.find((img) => img.id === imageId);
    if (!image) return;

    setEditingImageId(imageId);
    setBrightness(0);
    setContrast(0);
    setPreviewUrl(image.url);
  };

  // 明るさ・コントラスト調整のプレビュー
  useEffect(() => {
    if (!editingImageId || !previewUrl || !canvasRef.current) return;

    // Next.js / ブラウザ環境で安全に動作するように、Image コンストラクタではなく createElement を使用
    const img = document.createElement('img');
    img.crossOrigin = 'anonymous';
    img.src = previewUrl;

    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const adjusted = adjustImageBrightnessContrast(imageData, brightness, contrast);
      ctx.putImageData(adjusted, 0, 0);
    };
  }, [editingImageId, previewUrl, brightness, contrast]);

  // 調整を適用
  const applyAdjustment = async () => {
    if (!editingImageId) return;

    const image = images.find((img) => img.id === editingImageId);
    if (!image) return;

    try {
      const adjustedFile = await applyImageAdjustment(image.file, brightness, contrast);
      const newUrl = URL.createObjectURL(adjustedFile);

      // 元のURLを解放
      URL.revokeObjectURL(image.url);

      // 画像を更新
      updateImage(editingImageId, {
        file: adjustedFile,
        url: newUrl,
      });

      setPreviewUrl(newUrl);
      setBrightness(0);
      setContrast(0);
    } catch (error) {
      console.error('Failed to apply adjustment:', error);
      alert('画像の調整に失敗しました');
    }
  };

  // 調整をリセット
  const resetAdjustment = () => {
    setBrightness(0);
    setContrast(0);
    if (editingImageId) {
      const image = images.find((img) => img.id === editingImageId);
      if (image) {
        setPreviewUrl(image.url);
      }
    }
  };

  // 選択した画像で枠編集ページへ
  const proceedToLayout = () => {
    if (selectedImageIds.size === 0) {
      alert('枠編集する画像を選択してください');
      return;
    }

    // 選択した画像を見本に設定、それ以外は見本フラグを解除
    // ページ番号も設定（選択順に1, 2, 3...）
    const selectedIds = Array.from(selectedImageIds);
    const selectedImages = images.filter((img) => selectedIds.includes(img.id));
    selectedImages.forEach((img, index) => {
      updateImage(img.id, { isTemplate: true, pageNumber: index + 1 });
    });
    // 選択されていない画像は見本フラグを解除
    images.forEach((img) => {
      if (!selectedIds.includes(img.id)) {
        updateImage(img.id, { isTemplate: false });
      }
    });

    // 最初の選択画像で枠編集ページへ
    router.push(`/template?imageId=${selectedIds[0]}`);
  };

  if (allImages.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-[#1a1a1a]">
        <WorkflowHeader />
        {/* ヘッダー */}
        <div className="sticky top-[48px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
          <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  router.push('/');
                }}
                className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
              >
                ← ホーム
              </button>
              <h1 className="text-base font-semibold text-[#e0e0e0]">見本画像のアップロード</h1>
            </div>
          </div>
        </div>

        {/* メインコンテンツ */}
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-2xl w-full space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-lg font-semibold text-[#e0e0e0]">見本画像をアップロード</h2>
              <p className="text-sm text-[#707070]">
                解答付き解答用紙を1枚アップロードしてください
              </p>
            </div>
            <div className="p-6 bg-[#252525] border border-[#3a3a3a] rounded">
              <ImageUploader isTemplate={true} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#1a1a1a]">
      <WorkflowHeader />
      {/* ヘッダー */}
      <div className="sticky top-[48px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                if (images.length > 0) {
                  const confirmed = window.confirm(
                    `ホームページに戻ります。\n\n読み込んだ画像（${images.length}枚）は削除されます。\nこの操作は取り消せません。\n\n続行しますか？`
                  );
                  if (confirmed) {
                    clearAll();
                    router.push('/');
                  }
                } else {
                  router.push('/');
                }
              }}
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors cursor-pointer"
            >
              ← ホーム
            </button>
            <h1 className="text-base font-semibold text-[#e0e0e0]">見本画像の選択・補正</h1>
            <span className="text-xs text-[#707070]">
              {selectedImageIds.size}枚選択中
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => rotateAll(-90)}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
            >
              すべて左90°
            </button>
            <button
              onClick={() => rotateAll(90)}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
            >
              すべて右90°
            </button>
            {allImages.length > selectedImageIds.size && (
              <button
                onClick={handleDeleteUnselected}
                className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-red-500/50 text-red-400 rounded hover:bg-red-500/20 hover:border-red-500 transition-all"
              >
                未選択を削除 ({allImages.length - selectedImageIds.size}枚)
              </button>
            )}
            <button
              onClick={proceedToLayout}
              disabled={selectedImageIds.size === 0}
              className="px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ✓ 選択した画像で枠編集へ ({selectedImageIds.size}枚)
            </button>
          </div>
        </div>
      </div>

      {/* メインコンテンツ */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左側：画像一覧 */}
        <div className="w-80 border-r border-[#3a3a3a] bg-[#1a1a1a] overflow-y-auto">
          <div className="p-4 space-y-3">
            {allImages.map((image) => {
              const isSelected = selectedImageIds.has(image.id);
              const isEditing = editingImageId === image.id;
              const isTemplate = image.isTemplate ?? false;
              const rotation = image.rotation ?? 0;

              return (
                <div
                  key={image.id}
                  className={`relative border-2 rounded overflow-hidden cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#ff764d] bg-[#2a1a1a]'
                      : 'border-[#3a3a3a] bg-[#252525] hover:border-[#4a4a4a]'
                  } ${isEditing ? 'ring-2 ring-blue-500' : ''} ${isTemplate ? 'ring-1 ring-yellow-500/50' : ''}`}
                  onClick={() => toggleImageSelection(image.id)}
                >
                  {/* 画像 */}
                  <div className="relative aspect-[3/4] bg-gray-900">
                    <img
                      src={image.url}
                      alt={image.file.name}
                      className="w-full h-full object-contain"
                      style={{
                        transform: `rotate(${rotation}deg)`,
                      }}
                    />
                    {/* 選択チェックマーク */}
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-6 h-6 bg-[#ff764d] rounded-full flex items-center justify-center">
                        <span className="text-white text-xs">✓</span>
                      </div>
                    )}
                    {/* 見本バッジ */}
                    {isTemplate && (
                      <div className="absolute top-2 left-2 px-2 py-1 bg-yellow-500 text-white text-[10px] rounded">
                        見本
                      </div>
                    )}
                    {/* 編集バッジ */}
                    {isEditing && (
                      <div className={`absolute ${isTemplate ? 'top-8' : 'top-2'} left-2 px-2 py-1 bg-blue-500 text-white text-[10px] rounded`}>
                        編集中
                      </div>
                    )}
                  </div>

                  {/* 画像情報と操作ボタン */}
                  <div className="p-2 bg-[#1a1a1a] space-y-2">
                    <p className="text-[10px] text-[#a0a0a0] truncate" title={image.file.name}>
                      {image.file.name}
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          rotateImage(image.id, -90);
                        }}
                        className="flex-1 px-2 py-1 text-[9px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                      >
                        ↺
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          rotateImage(image.id, 90);
                        }}
                        className="flex-1 px-2 py-1 text-[9px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                      >
                        ↻
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditing(image.id);
                        }}
                        className="flex-1 px-2 py-1 text-[9px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                      >
                        画像補正
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteImage(image.id);
                        }}
                        className="px-2 py-1 text-[9px] bg-[#2d2d2d] border border-red-500/50 text-red-400 rounded hover:bg-red-500/20 hover:border-red-500 transition-all"
                      >
                        削除
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 右側：画像編集エリア */}
        <div className="flex-1 flex flex-col bg-[#1a1a1a]">
          {editingImageId ? (
            <>
              <div className="p-4 border-b border-[#3a3a3a] bg-[#252525]">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-[#e0e0e0]">画像補正</h2>
                  <button
                    onClick={() => {
                      setEditingImageId(null);
                      setPreviewUrl(null);
                      setBrightness(0);
                      setContrast(0);
                    }}
                    className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                  >
                    閉じる
                  </button>
                </div>

                {/* 明るさ調整 */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-[#a0a0a0]">明るさ</label>
                    <span className="text-xs text-[#707070]">{brightness > 0 ? '+' : ''}{brightness}</span>
                  </div>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={brightness}
                    onChange={(e) => setBrightness(parseInt(e.target.value))}
                    className="w-full h-2 bg-[#1a1a1a] rounded-lg appearance-none cursor-pointer accent-[#ff764d]"
                  />
                </div>

                {/* コントラスト調整 */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-[#a0a0a0]">コントラスト</label>
                    <span className="text-xs text-[#707070]">{contrast > 0 ? '+' : ''}{contrast}</span>
                  </div>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={contrast}
                    onChange={(e) => setContrast(parseInt(e.target.value))}
                    className="w-full h-2 bg-[#1a1a1a] rounded-lg appearance-none cursor-pointer accent-[#ff764d]"
                  />
                </div>

                {/* 操作ボタン */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={resetAdjustment}
                    disabled={brightness === 0 && contrast === 0}
                    className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-50"
                  >
                    リセット
                  </button>
                  <button
                    onClick={applyAdjustment}
                    disabled={brightness === 0 && contrast === 0}
                    className="flex-1 px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-50"
                  >
                    調整を適用
                  </button>
                </div>
              </div>

              {/* プレビュー */}
              <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-gray-900">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-full object-contain"
                  style={{ display: previewUrl ? 'block' : 'none' }}
                />
                {!previewUrl && (
                  <p className="text-sm text-[#707070]">画像を読み込み中...</p>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-2">
                <p className="text-sm text-[#707070]">画像を選択して「画像補正」ボタンをクリック</p>
                <p className="text-xs text-[#707070]">明るさ・コントラストを調整できます</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TemplateSelectPage() {
  return (
    <AuthGuard>
      <TemplateSelectPageContent />
    </AuthGuard>
  );
}

