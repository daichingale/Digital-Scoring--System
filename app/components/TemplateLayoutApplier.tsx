'use client';

import { useState } from 'react';
import { useScoringStore } from '@/app/store/scoringStore';

export function TemplateLayoutApplier() {
  const { images, updateImage } = useScoringStore();
  const [isApplying, setIsApplying] = useState(false);

  const templateImage = images.find((img) => img.isTemplate);
  const studentImages = images.filter((img) => !img.isTemplate);

  const handleApplyLayout = () => {
    if (!templateImage || !templateImage.questionBoxes || templateImage.questionBoxes.length === 0) {
      alert('見本画像が見つからないか、枠が設定されていません');
      return;
    }

    if (studentImages.length === 0) {
      alert('生徒の解答用紙がありません');
      return;
    }

    if (!confirm(`${studentImages.length}枚の生徒の解答用紙に見本の枠を適用しますか？`)) {
      return;
    }

    setIsApplying(true);
    
    // 見本の枠を全生徒画像に適用
    studentImages.forEach((studentImage) => {
      updateImage(studentImage.id, {
        questionBoxes: templateImage.questionBoxes,
        layoutOffset: { x: 0, y: 0 }, // 初期オフセットは0
      });
    });

    setIsApplying(false);
    alert(`${studentImages.length}枚の画像に枠を適用しました`);
  };

  if (!templateImage) {
    return (
      <div className="p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
        <p className="text-xs text-[#707070]">見本画像を設定してください</p>
      </div>
    );
  }

  if (templateImage.questionBoxes?.length === 0) {
    return (
      <div className="p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
        <p className="text-xs text-[#707070]">見本画像に枠が設定されていません</p>
      </div>
    );
  }

  return (
    <div className="p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-[#e0e0e0]">見本の枠を適用</p>
          <p className="text-[10px] text-[#707070] mt-0.5">
            見本: {templateImage.questionBoxes?.length || 0}個の枠
          </p>
          <p className="text-[10px] text-[#707070]">
            生徒: {studentImages.length}枚
          </p>
        </div>
        <button
          onClick={handleApplyLayout}
          disabled={isApplying || studentImages.length === 0}
          className="px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isApplying ? '適用中...' : '一括適用'}
        </button>
      </div>
    </div>
  );
}

