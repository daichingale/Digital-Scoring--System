'use client';

import { useState, useEffect } from 'react';
import { useScoringStore } from '@/app/store/scoringStore';
import { getCachedCroppedImage, cacheCroppedImage } from '@/app/lib/image/croppedImageCache';

interface CroppedImage {
  questionNumber: number;
  majorNumber?: number;
  templateImage: string; // 見本の切り出し画像（base64）
  studentImage: string; // 生徒の切り出し画像（base64）
}

export function CroppedScoringView({ templateImageId, studentImageId }: { templateImageId: string; studentImageId: string }) {
  const { images, updateImage } = useScoringStore();
  const [croppedImages, setCroppedImages] = useState<CroppedImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const templateImage = images.find((img) => img.id === templateImageId);
  const studentImage = images.find((img) => img.id === studentImageId);

  useEffect(() => {
    if (templateImage && studentImage && templateImage.questionBoxes && templateImage.questionBoxes.length > 0) {
      generateCroppedImages();
    }
  }, [templateImage, studentImage]);

  const generateCroppedImages = async () => {
    if (!templateImage || !studentImage || !templateImage.questionBoxes) return;

    setIsLoading(true);
    try {
      const crops: CroppedImage[] = [];

      // 見本画像と生徒画像を読み込む
      const templateImg = new window.Image();
      templateImg.crossOrigin = 'anonymous';
      templateImg.src = templateImage.url;

      const studentImg = new window.Image();
      studentImg.crossOrigin = 'anonymous';
      studentImg.src = studentImage.url;

      await Promise.all([
        new Promise((resolve) => { templateImg.onload = resolve; }),
        new Promise((resolve) => { studentImg.onload = resolve; }),
      ]);

      // 各枠を切り出し
      for (const box of templateImage.questionBoxes) {
        const offset = studentImage.layoutOffset || { x: 0, y: 0 };
        
        // キャッシュをチェック
        const cacheKey = {
          templateImageId: templateImage.id,
          studentImageId: studentImage.id,
          questionNumber: box.questionNumber,
          majorNumber: box.majorNumber,
          layoutOffset: offset,
        };
        
        const cached = await getCachedCroppedImage(cacheKey);
        
        if (cached) {
          // キャッシュから取得
          crops.push({
            questionNumber: box.questionNumber,
            majorNumber: box.majorNumber,
            templateImage: cached.templateImage,
            studentImage: cached.studentImage,
          });
          continue;
        }

        // 見本の切り出し
        const templateCrop = await cropImage(
          templateImg,
          box.xNorm * templateImg.naturalWidth,
          box.yNorm * templateImg.naturalHeight,
          box.widthNorm * templateImg.naturalWidth,
          box.heightNorm * templateImg.naturalHeight
        );

        // 生徒の切り出し（位置補正オフセットを考慮）
        const studentX = (box.xNorm + offset.x) * studentImg.naturalWidth;
        const studentY = (box.yNorm + offset.y) * studentImg.naturalHeight;
        const studentWidth = box.widthNorm * studentImg.naturalWidth;
        const studentHeight = box.heightNorm * studentImg.naturalHeight;

        const studentCrop = await cropImage(
          studentImg,
          studentX,
          studentY,
          studentWidth,
          studentHeight
        );

        // キャッシュに保存
        await cacheCroppedImage(cacheKey, templateCrop, studentCrop);

        crops.push({
          questionNumber: box.questionNumber,
          majorNumber: box.majorNumber,
          templateImage: templateCrop,
          studentImage: studentCrop,
        });
      }

      // 問番号でソート
      crops.sort((a, b) => {
        if (a.majorNumber !== undefined && b.majorNumber !== undefined) {
          if (a.majorNumber !== b.majorNumber) {
            return a.majorNumber - b.majorNumber;
          }
        }
        return a.questionNumber - b.questionNumber;
      });

      setCroppedImages(crops);
    } catch (error) {
      console.error('Failed to generate cropped images:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const cropImage = (img: HTMLImageElement, x: number, y: number, width: number, height: number): Promise<string> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }

      ctx.drawImage(img, x, y, width, height, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <p className="text-sm text-[#707070]">切り出し画像を生成中...</p>
      </div>
    );
  }

  if (croppedImages.length === 0) {
    return (
      <div className="flex items-center justify-center p-8">
        <p className="text-sm text-[#707070]">切り出し画像がありません</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(100vh-200px)]">
      <div className="grid grid-cols-1 gap-4">
        {croppedImages.map((crop, index) => (
          <div
            key={index}
            className="bg-[#252525] border border-[#3a3a3a] rounded p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#e0e0e0]">
                {crop.majorNumber !== undefined
                  ? `大問${crop.majorNumber} 問${crop.questionNumber}`
                  : `問${crop.questionNumber}`}
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-[#707070] mb-2">見本（解答）</p>
                <img
                  src={crop.templateImage}
                  alt={`見本 問${crop.questionNumber}`}
                  className="w-full border border-[#3a3a3a] rounded"
                />
              </div>
              <div>
                <p className="text-xs text-[#707070] mb-2">生徒の解答</p>
                <img
                  src={crop.studentImage}
                  alt={`生徒 問${crop.questionNumber}`}
                  className="w-full border border-[#3a3a3a] rounded"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

