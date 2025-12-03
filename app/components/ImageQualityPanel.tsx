'use client';

import { useState, useEffect } from 'react';
import { ScoringImage } from '@/app/store/scoringStore';
import { assessImageQuality, autoCorrectImage, ImageQualityResult } from '@/app/lib/image/qualityAssessment';
import { useScoringStore } from '@/app/store/scoringStore';

interface ImageQualityPanelProps {
  image: ScoringImage;
}

export function ImageQualityPanel({ image }: ImageQualityPanelProps) {
  const [qualityResult, setQualityResult] = useState<ImageQualityResult | null>(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [isCorrecting, setIsCorrecting] = useState(false);
  const { updateImage } = useScoringStore();

  // 画像が変更されたら品質評価を実行
  useEffect(() => {
    if (image.file) {
      assessQuality();
    }
  }, [image.id, image.url]);

  const assessQuality = async () => {
    if (!image.file) return;
    
    setIsAssessing(true);
    try {
      const result = await assessImageQuality(image.file);
      setQualityResult(result);
    } catch (error) {
      console.error('品質評価エラー:', error);
    } finally {
      setIsAssessing(false);
    }
  };

  const handleAutoCorrect = async () => {
    if (!image.file || !qualityResult) return;
    
    setIsCorrecting(true);
    try {
      const correctedFile = await autoCorrectImage(image.file);
      
      // 補正後の画像をストアに反映
      const correctedUrl = URL.createObjectURL(correctedFile);
      
      // 元のURLを解放
      if (image.url.startsWith('blob:')) {
        URL.revokeObjectURL(image.url);
      }
      
      updateImage(image.id, {
        file: correctedFile,
        url: correctedUrl,
      });
      
      // 補正後に再評価
      await assessQuality();
      
      alert('画像の自動補正が完了しました。');
    } catch (error) {
      console.error('自動補正エラー:', error);
      alert('自動補正に失敗しました。');
    } finally {
      setIsCorrecting(false);
    }
  };

  if (isAssessing) {
    return (
      <div className="p-3 border-t border-[#3a3a3a] bg-[#252525]">
        <div className="text-[10px] text-[#a0a0a0]">画像品質を評価中...</div>
      </div>
    );
  }

  if (!qualityResult) {
    return (
      <div className="p-3 border-t border-[#3a3a3a] bg-[#252525]">
        <button
          onClick={assessQuality}
          className="px-3 py-1.5 bg-[#4ade80] text-white text-[10px] rounded hover:bg-[#5ee88a] transition-colors"
        >
          品質評価を実行
        </button>
      </div>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-[#4ade80]';
    if (score >= 60) return 'text-[#fbbf24]';
    return 'text-[#f87171]';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return '良好';
    if (score >= 60) return '普通';
    return '要改善';
  };

  return (
    <div className="p-3 border-t border-[#3a3a3a] bg-[#252525]">
      <div className="space-y-3">
        {/* 総合スコア */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[10px] font-semibold text-[#e0e0e0]">画像品質評価</h3>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold ${getScoreColor(qualityResult.score)}`}>
                {qualityResult.score}点
              </span>
              <span className={`text-[9px] ${getScoreColor(qualityResult.score)}`}>
                ({getScoreLabel(qualityResult.score)})
              </span>
            </div>
          </div>
          
          {/* 詳細スコア */}
          <div className="grid grid-cols-3 gap-2 mb-2">
            <div className="bg-[#1a1a1a] p-2 rounded border border-[#3a3a3a]">
              <div className="text-[8px] text-[#707070] mb-1">鮮明度</div>
              <div className={`text-[10px] font-semibold ${qualityResult.sharpness >= 60 ? 'text-[#4ade80]' : qualityResult.sharpness >= 40 ? 'text-[#fbbf24]' : 'text-[#f87171]'}`}>
                {qualityResult.sharpness}
              </div>
            </div>
            <div className="bg-[#1a1a1a] p-2 rounded border border-[#3a3a3a]">
              <div className="text-[8px] text-[#707070] mb-1">明るさ</div>
              <div className={`text-[10px] font-semibold ${qualityResult.brightness >= 30 && qualityResult.brightness <= 70 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>
                {qualityResult.brightness}
              </div>
            </div>
            <div className="bg-[#1a1a1a] p-2 rounded border border-[#3a3a3a]">
              <div className="text-[8px] text-[#707070] mb-1">コントラスト</div>
              <div className={`text-[10px] font-semibold ${qualityResult.contrast >= 40 ? 'text-[#4ade80]' : qualityResult.contrast >= 20 ? 'text-[#fbbf24]' : 'text-[#f87171]'}`}>
                {qualityResult.contrast}
              </div>
            </div>
          </div>
        </div>

        {/* 推奨改善点 */}
        {qualityResult.recommendations.length > 0 && (
          <div>
            <h4 className="text-[9px] font-semibold text-[#e0e0e0] mb-1.5">推奨改善点</h4>
            <ul className="space-y-1">
              {qualityResult.recommendations.map((rec, index) => (
                <li key={index} className="text-[9px] text-[#f87171] flex items-start gap-1.5">
                  <span className="text-[#f87171] mt-0.5">⚠</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 自動補正ボタン */}
        {qualityResult.recommendations.length > 0 && (
          <button
            onClick={handleAutoCorrect}
            disabled={isCorrecting}
            className="w-full px-3 py-2 bg-[#4ade80] text-white text-[10px] rounded hover:bg-[#5ee88a] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {isCorrecting ? '補正中...' : '自動補正を適用'}
          </button>
        )}

        {/* 再評価ボタン */}
        <button
          onClick={assessQuality}
          className="w-full px-3 py-1.5 bg-[#1a1a1a] border border-[#3a3a3a] text-[#e0e0e0] text-[10px] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors"
        >
          再評価
        </button>
      </div>
    </div>
  );
}

