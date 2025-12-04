'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { QuestionLayoutEditor } from '@/app/components/QuestionLayoutEditor';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import { AuthGuard } from '@/app/components/AuthGuard';
import Link from 'next/link';
import { adjustImageBrightnessContrast, applyImageAdjustment } from '@/app/lib/image/adjustment';

function PositionAdjustPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { images, currentImageId, setCurrentImage, updateImage } = useScoringStore();
  
  const templateImages = images.filter((img) => img.isTemplate);
  const studentImages = images.filter((img) => !img.isTemplate);
  const templateImage = templateImages[0];
  
  // URLパラメータから画像IDを取得、または最初の生徒画像を取得
  const imageIdFromUrl = searchParams.get('imageId');
  const currentStudentImage = imageIdFromUrl
    ? studentImages.find((img) => img.id === imageIdFromUrl)
    : studentImages[0];

  const [activeImageId, setActiveImageId] = useState<string | null>(
    imageIdFromUrl || studentImages[0]?.id || null
  );

  // 画像調整用の状態
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // URLパラメータが変更されたらアクティブ画像を更新
  useEffect(() => {
    if (imageIdFromUrl) {
      const image = studentImages.find((img) => img.id === imageIdFromUrl);
      if (image && activeImageId !== imageIdFromUrl) {
        setActiveImageId(imageIdFromUrl);
        setCurrentImage(imageIdFromUrl);
      }
    } else if (studentImages.length > 0 && !activeImageId) {
      // URLパラメータがない場合は最初の画像を選択
      const firstImage = studentImages[0];
      if (firstImage) {
        setActiveImageId(firstImage.id);
        setCurrentImage(firstImage.id);
        router.replace(`/position-adjust?imageId=${firstImage.id}`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageIdFromUrl, studentImages.length]);

  // アクティブ画像が変更されたらURLを更新（無限ループを防ぐため、URLパラメータと異なる場合のみ）
  useEffect(() => {
    if (activeImageId && activeImageId !== imageIdFromUrl) {
      const imageExists = studentImages.some(img => img.id === activeImageId);
      if (imageExists) {
        const newUrl = `/position-adjust?imageId=${activeImageId}`;
        const currentUrl = window.location.pathname + window.location.search;
        if (currentUrl !== newUrl) {
          router.replace(newUrl);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeImageId]);

  // 現在の画像のインデックス
  const currentIndex = studentImages.findIndex((img) => img.id === activeImageId);

  // 前の画像に移動
  const goToPrevious = () => {
    if (currentIndex > 0) {
      const prevImage = studentImages[currentIndex - 1];
      setActiveImageId(prevImage.id);
      setCurrentImage(prevImage.id);
    }
  };

  // 次の画像に移動
  const goToNext = () => {
    if (currentIndex < studentImages.length - 1) {
      const nextImage = studentImages[currentIndex + 1];
      setActiveImageId(nextImage.id);
      setCurrentImage(nextImage.id);
    }
  };

  // 矢印キーで位置を微調整
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!currentStudentImage) return;

    const step = e.shiftKey ? 10 : 1; // Shiftキーを押していると10px、そうでなければ1px
    const currentOffset = currentStudentImage.layoutOffset || { x: 0, y: 0 };

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        updateImage(currentStudentImage.id, {
          layoutOffset: { x: currentOffset.x - step, y: currentOffset.y },
        });
        break;
      case 'ArrowRight':
        e.preventDefault();
        updateImage(currentStudentImage.id, {
          layoutOffset: { x: currentOffset.x + step, y: currentOffset.y },
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        updateImage(currentStudentImage.id, {
          layoutOffset: { x: currentOffset.x, y: currentOffset.y - step },
        });
        break;
      case 'ArrowDown':
        e.preventDefault();
        updateImage(currentStudentImage.id, {
          layoutOffset: { x: currentOffset.x, y: currentOffset.y + step },
        });
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          if (e.key === 'ArrowLeft') {
            goToPrevious();
          } else {
            goToNext();
          }
        }
        break;
    }
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStudentImage, currentIndex, studentImages]);

  // 画像の回転
  const rotateImage = (delta: number) => {
    if (!currentStudentImage) return;
    const current = currentStudentImage.rotation ?? 0;
    const next = (((current + delta) % 360) + 360) % 360;
    updateImage(currentStudentImage.id, { rotation: next });
  };

  // 明るさ・コントラストのプレビュー
  const handleBrightnessContrastChange = async (newBrightness: number, newContrast: number) => {
    if (!currentStudentImage || !currentStudentImage.file) return;

    setBrightness(newBrightness);
    setContrast(newContrast);

    // プレビューURLをクリア
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    // 調整値が0の場合はプレビューを表示しない
    if (newBrightness === 0 && newContrast === 0) {
      return;
    }

    try {
      const adjustedFile = await applyImageAdjustment(
        currentStudentImage.file,
        newBrightness,
        newContrast
      );
      const url = URL.createObjectURL(adjustedFile);
      setPreviewUrl(url);
    } catch (error) {
      console.error('Failed to adjust image:', error);
    }
  };

  // アクティブ画像が変更されたらプレビューをクリア
  useEffect(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setBrightness(0);
    setContrast(0);
  }, [activeImageId]);

  // 調整を適用
  const applyAdjustment = async () => {
    if (!currentStudentImage || !currentStudentImage.file) return;

    try {
      const adjustedFile = await applyImageAdjustment(
        currentStudentImage.file,
        brightness,
        contrast
      );
      
      // 新しいFileオブジェクトで画像を更新
      const newImageUrl = URL.createObjectURL(adjustedFile);
      const response = await fetch(newImageUrl);
      const blob = await response.blob();
      const newFile = new File([blob], currentStudentImage.file.name, { type: currentStudentImage.file.type });

      updateImage(currentStudentImage.id, {
        file: newFile,
      });

      // プレビューをクリア
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setBrightness(0);
      setContrast(0);
    } catch (error) {
      console.error('Failed to apply adjustment:', error);
      alert('画像の調整に失敗しました');
    }
  };

  // 位置をリセット
  const resetPosition = () => {
    if (!currentStudentImage) return;
    updateImage(currentStudentImage.id, {
      layoutOffset: { x: 0, y: 0 },
    });
  };

  if (!templateImage) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg text-[#707070]">見本画像が設定されていません</p>
          <Link
            href="/template/select"
            className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            見本画像を選択
          </Link>
        </div>
      </div>
    );
  }

  if (studentImages.length === 0) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg text-[#707070]">生徒の解答画像がアップロードされていません</p>
          <Link
            href="/scoring"
            className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            生徒解答をアップロード
          </Link>
        </div>
      </div>
    );
  }

  if (!currentStudentImage) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg text-[#707070]">画像が見つかりません</p>
          <Link
            href="/scoring"
            className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            採点ページに戻る
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0]">
      <WorkflowHeader />
      {/* ヘッダー */}
      <div className="sticky top-[49px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/scoring"
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              ← 生徒解答アップロードに戻る
            </Link>
            <h1 className="text-base font-semibold text-[#e0e0e0]">位置合わせ</h1>
            <span className="text-xs text-[#707070]">
              {currentIndex + 1} / {studentImages.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={goToPrevious}
              disabled={currentIndex === 0}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ← 前へ
            </button>
            <button
              onClick={goToNext}
              disabled={currentIndex === studentImages.length - 1}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              次へ →
            </button>
            <button
              onClick={() => router.push('/cropped-scoring')}
              className="px-4 py-2 text-sm bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors font-medium"
            >
              切り出し採点へ →
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-3 md:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-6">
          {/* メインエリア：位置合わせエディタ */}
          <div className="lg:col-span-2 order-2 lg:order-1">
            <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-[#e0e0e0] mb-2">位置合わせ</h2>
                <p className="text-xs text-[#707070] mb-3">
                  見本画像の枠に合わせて、生徒の解答画像をドラッグまたは矢印キーで移動してください。
                </p>
                <div className="flex items-center gap-2 mb-2">
                  <button
                    onClick={resetPosition}
                    className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                  >
                    位置をリセット
                  </button>
                  <span className="text-[10px] text-[#707070]">
                    現在のオフセット: X {Math.round(currentStudentImage.layoutOffset?.x || 0)}px, Y {Math.round(currentStudentImage.layoutOffset?.y || 0)}px
                  </span>
                </div>
              </div>
              <div className="border border-[#3a3a3a] rounded bg-[#1a1a1a] min-h-[400px] md:min-h-[600px]">
                <QuestionLayoutEditor
                  image={currentStudentImage}
                  readOnly={true}
                  isPositionAdjustMode={true}
                  templateImage={templateImage}
                />
              </div>
            </div>
          </div>

          {/* サイドバー：画像調整 */}
          <div className="space-y-4 order-1 lg:order-2">
            {/* 回転 */}
            <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
              <h3 className="text-sm font-semibold text-[#e0e0e0] mb-3">画像の回転</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => rotateImage(-90)}
                  className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                >
                  左90°
                </button>
                <button
                  onClick={() => rotateImage(90)}
                  className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                >
                  右90°
                </button>
                <span className="text-xs text-[#707070]">
                  {currentStudentImage.rotation || 0}°
                </span>
              </div>
            </div>

            {/* 明るさ・コントラスト */}
            <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
              <h3 className="text-sm font-semibold text-[#e0e0e0] mb-3">明るさ・コントラスト</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[#a0a0a0] mb-2">
                    明るさ: {brightness}
                  </label>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={brightness}
                    onChange={(e) => handleBrightnessContrastChange(Number(e.target.value), contrast)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#a0a0a0] mb-2">
                    コントラスト: {contrast}
                  </label>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={contrast}
                    onChange={(e) => handleBrightnessContrastChange(brightness, Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={applyAdjustment}
                    disabled={brightness === 0 && contrast === 0}
                    className="px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    調整を適用
                  </button>
                  <button
                    onClick={() => {
                      setBrightness(0);
                      setContrast(0);
                      if (previewUrl) {
                        URL.revokeObjectURL(previewUrl);
                        setPreviewUrl(null);
                      }
                    }}
                    className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] transition-colors"
                  >
                    リセット
                  </button>
                </div>
              </div>
            </div>

            {/* 操作説明 */}
            <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4">
              <h3 className="text-xs font-semibold text-[#e0e0e0] mb-2">操作方法</h3>
              <ul className="text-[10px] text-[#707070] space-y-1">
                <li>• 画像をドラッグして移動</li>
                <li>• 矢印キーで1px移動</li>
                <li>• Shift+矢印キーで10px移動</li>
                <li>• Ctrl+←/→で前後の画像に移動</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PositionAdjustPage() {
  return (
    <AuthGuard>
      <PositionAdjustPageContent />
    </AuthGuard>
  );
}

