'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { AuthGuard } from '@/app/components/AuthGuard';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import Link from 'next/link';
import { adjustImageBrightnessContrast, applyImageAdjustment } from '@/app/lib/image/adjustment';
import { ImageUploader } from '@/app/components/ImageUploader';
import {
  applyAutoTrimToFile,
  applyAdvancedNoiseReductionToFile,
  applyPerspectiveTransformToFile,
  type NoiseReductionStrength,
  type PerspectivePoints,
} from '@/app/lib/image/advancedPreprocess';
import { getThumbnail } from '@/app/lib/image/thumbnail';
import { VerticalSlider } from '@/app/components/VerticalSlider';
import { NoiseReductionSlider } from '@/app/components/NoiseReductionSlider';
import { AutoTrimButton } from '@/app/components/AutoTrimButton';
import { PerspectiveButton } from '@/app/components/PerspectiveButton';
import Image from 'next/image';

function TemplateSelectPageContent() {
  const router = useRouter();
  const { images, updateImage, removeImage, clearAll, restoreOriginalImage } = useScoringStore();
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [brightness, setBrightness] = useState(0); // -100 ～ 100
  const [contrast, setContrast] = useState(0); // -100 ～ 100
  const [noiseReductionStrength, setNoiseReductionStrength] = useState<NoiseReductionStrength>('medium');
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sliderPosition, setSliderPosition] = useState({ x: 16, y: 80 }); // デフォルト位置（右上）
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [thumbnailUrls, setThumbnailUrls] = useState<Map<string, string>>(new Map());
  const [perspectiveMode, setPerspectiveMode] = useState(false);
  const [perspectivePoints, setPerspectivePoints] = useState<PerspectivePoints | null>(null);
  const [draggingPoint, setDraggingPoint] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const perspectiveCanvasRef = useRef<HTMLCanvasElement>(null);

  // 全画像を表示（見本フラグで可視化）
  const allImages = images;
  const templateImages = images.filter((img) => img.isTemplate);

  // サムネイルを生成
  useEffect(() => {
    const loadThumbnails = async () => {
      const newThumbnails = new Map<string, string>();
      
      for (const image of allImages) {
        if (!thumbnailUrls.has(image.id)) {
          try {
            const thumbnailUrl = await getThumbnail(image.file);
            newThumbnails.set(image.id, thumbnailUrl);
          } catch (error) {
            console.error('Failed to generate thumbnail:', error);
            // エラー時は元のURLを使用
            newThumbnails.set(image.id, image.url);
          }
        } else {
          newThumbnails.set(image.id, thumbnailUrls.get(image.id)!);
        }
      }
      
      setThumbnailUrls(newThumbnails);
    };

    if (allImages.length > 0) {
      loadThumbnails();
    }
  }, [allImages]);

  // クリーンアップ: サムネイルURLを解放
  useEffect(() => {
    return () => {
      thumbnailUrls.forEach((url) => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, []);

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

  // 画像編集モード開始（既に編集中の場合は閉じる）
  const startEditing = (imageId: string) => {
    // 既に同じ画像を編集中の場合は編集画面を閉じる
    if (editingImageId === imageId) {
      closeEditingPanel();
      return;
    }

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

    setIsProcessing(true);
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
    } finally {
      setIsProcessing(false);
    }
  };

  // 自動トリミングを適用
  const applyAutoTrim = async () => {
    if (!editingImageId) return;

    const image = images.find((img) => img.id === editingImageId);
    if (!image) return;

    setIsProcessing(true);
    try {
      const trimmedFile = await applyAutoTrimToFile(image.file, { threshold: 10, padding: 5 });
      const newUrl = URL.createObjectURL(trimmedFile);

      // 元のファイルとURLを保存（まだ保存されていない場合のみ）
      const originalFile = image.originalFile || image.file;
      const originalUrl = image.originalUrl || image.url;

      // 現在のURLを解放（元のURLでない場合のみ）
      if (image.url !== originalUrl) {
      URL.revokeObjectURL(image.url);
      }

      // 画像を更新（元のファイルを保存）
      updateImage(editingImageId, {
        file: trimmedFile,
        url: newUrl,
        originalFile: originalFile,
        originalUrl: originalUrl,
        isProcessed: true,
      });

      setPreviewUrl(newUrl);
      alert('余白を自動で除去しました');
    } catch (error) {
      console.error('Failed to apply auto trim:', error);
      alert('自動トリミングに失敗しました');
    } finally {
      setIsProcessing(false);
    }
  };

  // ノイズ除去を適用
  const applyNoiseReduction = async () => {
    if (!editingImageId) return;

    const image = images.find((img) => img.id === editingImageId);
    if (!image) return;

    setIsProcessing(true);
    try {
      const denoisedFile = await applyAdvancedNoiseReductionToFile(image.file, {
        strength: noiseReductionStrength,
      });
      const newUrl = URL.createObjectURL(denoisedFile);

      // 元のファイルとURLを保存（まだ保存されていない場合のみ）
      const originalFile = image.originalFile || image.file;
      const originalUrl = image.originalUrl || image.url;

      // 現在のURLを解放（元のURLでない場合のみ）
      if (image.url !== originalUrl) {
      URL.revokeObjectURL(image.url);
      }

      // 画像を更新（元のファイルを保存）
      updateImage(editingImageId, {
        file: denoisedFile,
        url: newUrl,
        originalFile: originalFile,
        originalUrl: originalUrl,
        isProcessed: true,
      });

      setPreviewUrl(newUrl);
      alert('ノイズ除去を適用しました');
    } catch (error) {
      console.error('Failed to apply noise reduction:', error);
      alert('ノイズ除去に失敗しました');
    } finally {
      setIsProcessing(false);
    }
  };

  // 調整をリセット
  const resetAdjustment = () => {
    setBrightness(0);
    setContrast(0);
    setPerspectiveMode(false);
    if (editingImageId) {
      const image = images.find((img) => img.id === editingImageId);
      if (image) {
        setPreviewUrl(image.url);
        // 透視変換の初期点をリセット
        if (perspectiveCanvasRef.current) {
          const canvas = perspectiveCanvasRef.current;
          const rect = canvas.getBoundingClientRect();
          setPerspectivePoints({
            topLeft: { x: rect.width * 0.1, y: rect.height * 0.1 },
            topRight: { x: rect.width * 0.9, y: rect.height * 0.1 },
            bottomLeft: { x: rect.width * 0.1, y: rect.height * 0.9 },
            bottomRight: { x: rect.width * 0.9, y: rect.height * 0.9 },
          });
        }
      }
    }
  };

  // 補正編集画面を閉じる
  const closeEditingPanel = () => {
    setEditingImageId(null);
    setPreviewUrl(null);
    setBrightness(0);
    setContrast(0);
    setPerspectiveMode(false);
    setNoiseReductionStrength('medium');
  };

  // スライダーセクションのドラッグ処理
  const handleSliderMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('input[type="range"]') || 
        (e.target as HTMLElement).closest('button')) {
      return; // スライダーやボタン上ではドラッグしない
    }
    setIsDraggingSlider(true);
    setDragStart({
      x: e.clientX - sliderPosition.x,
      y: e.clientY - sliderPosition.y,
    });
  };

  useEffect(() => {
    if (isDraggingSlider) {
      const handleMouseMove = (e: MouseEvent) => {
        const newX = Math.max(0, Math.min(window.innerWidth - 200, e.clientX - dragStart.x));
        const newY = Math.max(80, Math.min(window.innerHeight - 300, e.clientY - dragStart.y));
        setSliderPosition({ x: newX, y: newY });
      };

      const handleMouseUp = () => {
        setIsDraggingSlider(false);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDraggingSlider, dragStart, sliderPosition]);

  // 透視変換を適用
  const applyPerspective = async () => {
    if (!editingImageId || !perspectivePoints) return;

    const image = images.find((img) => img.id === editingImageId);
    if (!image) return;

    setIsProcessing(true);
    try {
      // キャンバス座標を画像座標に変換
      if (!perspectiveCanvasRef.current) return;
      
      const canvas = perspectiveCanvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const img = document.createElement('img');
      const url = URL.createObjectURL(image.file);
      
      await new Promise((resolve) => {
        img.onload = () => {
          URL.revokeObjectURL(url);
          
          // キャンバス上の座標を画像の実際のサイズに変換
          const scaleX = img.width / rect.width;
          const scaleY = img.height / rect.height;
          
          const imagePoints: PerspectivePoints = {
            topLeft: {
              x: perspectivePoints.topLeft.x * scaleX,
              y: perspectivePoints.topLeft.y * scaleY,
            },
            topRight: {
              x: perspectivePoints.topRight.x * scaleX,
              y: perspectivePoints.topRight.y * scaleY,
            },
            bottomLeft: {
              x: perspectivePoints.bottomLeft.x * scaleX,
              y: perspectivePoints.bottomLeft.y * scaleY,
            },
            bottomRight: {
              x: perspectivePoints.bottomRight.x * scaleX,
              y: perspectivePoints.bottomRight.y * scaleY,
            },
          };
          
          applyPerspectiveTransformToFile(image.file, imagePoints)
            .then((transformedFile) => {
              const newUrl = URL.createObjectURL(transformedFile);
              
              // 元のファイルとURLを保存（まだ保存されていない場合のみ）
              const originalFile = image.originalFile || image.file;
              const originalUrl = image.originalUrl || image.url;

              // 現在のURLを解放（元のURLでない場合のみ）
              if (image.url !== originalUrl) {
              URL.revokeObjectURL(image.url);
              }

              // 画像を更新（元のファイルを保存）
              updateImage(editingImageId, {
                file: transformedFile,
                url: newUrl,
                originalFile: originalFile,
                originalUrl: originalUrl,
                isProcessed: true,
              });
              setPreviewUrl(newUrl);
              setPerspectiveMode(false);
              alert('歪み補正を適用しました');
              setIsProcessing(false);
            })
            .catch((error) => {
              console.error('Failed to apply perspective transform:', error);
              alert('歪み補正に失敗しました');
              setIsProcessing(false);
            });
          
          resolve(null);
        };
        img.src = url;
      });
    } catch (error) {
      console.error('Failed to apply perspective:', error);
      alert('歪み補正に失敗しました');
      setIsProcessing(false);
    }
  };

  // 透視変換ポイントのドラッグ処理
  const handlePerspectiveMouseDown = (e: React.MouseEvent) => {
    if (!perspectivePoints || !perspectiveCanvasRef.current) return;

    const canvas = perspectiveCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // クリック位置に最も近い点を検出
    const points = [
      { name: 'topLeft' as const, point: perspectivePoints.topLeft },
      { name: 'topRight' as const, point: perspectivePoints.topRight },
      { name: 'bottomLeft' as const, point: perspectivePoints.bottomLeft },
      { name: 'bottomRight' as const, point: perspectivePoints.bottomRight },
    ];

    const threshold = 20; // クリック判定の閾値（ピクセル）
    let closestPoint: typeof points[0] | null = null;
    let minDistance = Infinity;

    for (const p of points) {
      const distance = Math.sqrt(
        Math.pow(x - p.point.x, 2) + Math.pow(y - p.point.y, 2)
      );
      if (distance < threshold && distance < minDistance) {
        minDistance = distance;
        closestPoint = p;
      }
    }

    if (closestPoint) {
      e.preventDefault();
      e.stopPropagation();
      setDraggingPoint(closestPoint.name);
    }
  };

  const handlePerspectiveMouseMove = (e: React.MouseEvent) => {
    if (!draggingPoint || !perspectivePoints || !perspectiveCanvasRef.current) return;

    const canvas = perspectiveCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

    setPerspectivePoints({
      ...perspectivePoints,
      [draggingPoint]: { x, y },
    });
  };

  const handlePerspectiveMouseUp = () => {
    setDraggingPoint(null);
  };

  // 透視変換のプレビューを描画
  useEffect(() => {
    if (!perspectiveMode || !perspectivePoints || !perspectiveCanvasRef.current || !previewUrl) return;

    const canvas = perspectiveCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = document.createElement('img');
    img.crossOrigin = 'anonymous';
    img.src = previewUrl;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;

      // 画像を描画
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // 4点を結ぶ線を描画
      ctx.strokeStyle = '#ff764d';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(perspectivePoints.topLeft.x, perspectivePoints.topLeft.y);
      ctx.lineTo(perspectivePoints.topRight.x, perspectivePoints.topRight.y);
      ctx.lineTo(perspectivePoints.bottomRight.x, perspectivePoints.bottomRight.y);
      ctx.lineTo(perspectivePoints.bottomLeft.x, perspectivePoints.bottomLeft.y);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      // 各点を描画
      const points = [
        { ...perspectivePoints.topLeft, label: '左上' },
        { ...perspectivePoints.topRight, label: '右上' },
        { ...perspectivePoints.bottomLeft, label: '左下' },
        { ...perspectivePoints.bottomRight, label: '右下' },
      ];

      points.forEach((point, index) => {
        const isDragging = draggingPoint === (['topLeft', 'topRight', 'bottomLeft', 'bottomRight'][index] as keyof PerspectivePoints);
        ctx.fillStyle = isDragging ? '#fff' : '#ff764d';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isDragging ? '#ff764d' : '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    };

    img.onload = draw;
  }, [perspectiveMode, perspectivePoints, previewUrl, draggingPoint]);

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
          <div className="max-w-7xl mx-auto px-2 md:px-4 py-2.5 flex items-center justify-between gap-2 md:gap-4">
            <div className="flex items-center gap-2 md:gap-4 flex-wrap">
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
          <div className="flex items-center gap-1 md:gap-2 flex-wrap">
            <button
              onClick={() => rotateAll(-90)}
              className="px-2 md:px-3 py-1 md:py-1.5 text-[10px] md:text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
            >
              すべて左90°
            </button>
            <button
              onClick={() => rotateAll(90)}
              className="px-2 md:px-3 py-1 md:py-1.5 text-[10px] md:text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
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
              className="px-2 md:px-4 py-1.5 md:py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-[10px] md:text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              ✓ 選択した画像で枠編集へ ({selectedImageIds.size}枚)
            </button>
          </div>
        </div>
      </div>

      {/* メインコンテンツ */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* 左側：画像一覧 */}
        <div className="w-full md:w-80 border-r border-[#3a3a3a] bg-[#1a1a1a] overflow-y-auto max-h-[50vh] md:max-h-none">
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
                    <Image
                      src={thumbnailUrls.get(image.id) || image.url}
                      alt={image.file.name}
                      fill
                      className="object-contain"
                      loading="lazy"
                      unoptimized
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
        <div className="flex-1 flex flex-col bg-[#1a1a1a] min-h-[50vh] md:min-h-0">
          {editingImageId ? (
            <>
              <div className="p-4 border-b border-[#3a3a3a] bg-[#252525]">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-[#e0e0e0]">画像補正</h2>
                  <button
                    onClick={closeEditingPanel}
                    className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                  >
                    閉じる
                  </button>
                </div>

                {/* 補正機能はプレビュー画像上のスライダーセクションで調整できます */}
                <div className="mb-4">
                  <p className="text-xs text-[#707070]">全ての補正機能はプレビュー画像上のスライダーセクションで調整できます（ドラッグして移動可能）</p>
                  </div>
                {perspectiveMode && (
                  <div className="mb-4 p-2 bg-[#2d2d2d] border border-[#3a3a3a] rounded">
                    <p className="text-[9px] text-[#707070]">
                      画像上の4点をドラッグして、補正したい領域を指定してください
                    </p>
                </div>
                )}
                </div>

              {/* プレビュー */}
              <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-gray-900 relative">
                {/* 補正スライダー（ドラッグ可能、ふわっと表示） */}
                {editingImageId && previewUrl && (
                  <div 
                    className="fixed z-50 flex gap-3 items-end bg-[#252525]/90 backdrop-blur-sm border border-[#3a3a3a] rounded-lg p-3 shadow-lg animate-fade-in select-none"
                    style={{ 
                      pointerEvents: 'auto',
                      left: `${sliderPosition.x}px`,
                      top: `${sliderPosition.y}px`,
                      cursor: isDraggingSlider ? 'grabbing' : 'grab',
                    }}
                    onMouseDown={handleSliderMouseDown}
                  >
                    {/* ✕ボタン（右上） */}
                  <button
                      onClick={closeEditingPanel}
                      className="absolute -top-2 -right-2 w-5 h-5 flex items-center justify-center bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded-full hover:bg-[#444444] hover:border-[#ff764d] transition-colors text-[10px] shadow-lg z-10"
                      title="閉じる"
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      ×
                  </button>
                    
                    {!perspectiveMode && (
                      <>
                        <VerticalSlider
                          label="明るさ"
                          value={brightness}
                          min={-100}
                          max={100}
                          onChange={setBrightness}
                        />
                        <VerticalSlider
                          label="コントラスト"
                          value={contrast}
                          min={-100}
                          max={100}
                          onChange={setContrast}
                        />
                        <NoiseReductionSlider
                          strength={noiseReductionStrength}
                          onStrengthChange={setNoiseReductionStrength}
                          onApply={applyNoiseReduction}
                          isProcessing={isProcessing}
                        />
                        <AutoTrimButton
                          onApply={applyAutoTrim}
                          isProcessing={isProcessing}
                        />
                      </>
                    )}
                    <PerspectiveButton
                      isPerspectiveMode={perspectiveMode}
                      onToggle={() => {
                        setPerspectiveMode(!perspectiveMode);
                        if (!perspectiveMode && perspectiveCanvasRef.current && previewUrl) {
                          const canvas = perspectiveCanvasRef.current;
                          const rect = canvas.getBoundingClientRect();
                          setPerspectivePoints({
                            topLeft: { x: rect.width * 0.1, y: rect.height * 0.1 },
                            topRight: { x: rect.width * 0.9, y: rect.height * 0.1 },
                            bottomLeft: { x: rect.width * 0.1, y: rect.height * 0.9 },
                            bottomRight: { x: rect.width * 0.9, y: rect.height * 0.9 },
                          });
                        }
                      }}
                      onApply={applyPerspective}
                      isProcessing={isProcessing}
                      canApply={!!perspectivePoints}
                    />
                    <div className="flex flex-col gap-3 ml-1">
                      {(() => {
                        const editingImage = images.find((img) => img.id === editingImageId);
                        const canRestore = editingImage?.isProcessed && editingImage?.originalFile;
                        
                        return (
                          <>
                            {canRestore && (
                              <button
                                onClick={async () => {
                                  if (!editingImageId) return;
                                  
                                  // 元の画像に戻す
                                  restoreOriginalImage(editingImageId);
                                  
                                  // ストアが更新されるのを待つ
                                  await new Promise(resolve => setTimeout(resolve, 100));
                                  
                                  // 最新の状態を取得
                                  const { images: updatedImages } = useScoringStore.getState();
                                  const restoredImage = updatedImages.find((img) => img.id === editingImageId);
                                  if (restoredImage) {
                                    setPreviewUrl(restoredImage.url);
                        }
                      }}
                      disabled={isProcessing}
                                className="px-2 py-1 text-[9px] bg-[#f87171] border border-[#ff8181] text-white rounded hover:bg-[#ff8181] hover:border-[#ff9999] transition-colors disabled:opacity-50"
                                title="元に戻す"
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                ↶
                    </button>
                            )}
                            {!perspectiveMode && (
                              <>
                      <button
                                  onClick={resetAdjustment}
                                  disabled={brightness === 0 && contrast === 0 || isProcessing}
                                  className="px-2 py-1 text-[9px] bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors disabled:opacity-50"
                                  title="リセット"
                                  onMouseDown={(e) => e.stopPropagation()}
                                >
                                  ↺
                      </button>
                                <button
                                  onClick={applyAdjustment}
                                  disabled={brightness === 0 && contrast === 0 || isProcessing}
                                  className="px-2 py-1 text-[9px] bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-50"
                                  title="適用"
                                  onMouseDown={(e) => e.stopPropagation()}
                                >
                                  ✓
                                </button>
                              </>
                            )}
                          </>
                        );
                      })()}
                  </div>
                </div>
                )}
                {perspectiveMode ? (
                  <canvas
                    ref={perspectiveCanvasRef}
                    className="max-w-full max-h-full object-contain cursor-crosshair"
                    onMouseDown={handlePerspectiveMouseDown}
                    onMouseMove={handlePerspectiveMouseMove}
                    onMouseUp={handlePerspectiveMouseUp}
                    onMouseLeave={handlePerspectiveMouseUp}
                    style={{ display: previewUrl ? 'block' : 'none' }}
                  />
                ) : (
                  <canvas
                    ref={canvasRef}
                    className="max-w-full max-h-full object-contain"
                    style={{ display: previewUrl ? 'block' : 'none' }}
                  />
                )}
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

