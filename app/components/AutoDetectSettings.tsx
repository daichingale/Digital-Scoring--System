'use client';

import { useState } from 'react';

interface AutoDetectSettingsProps {
  onClose: () => void;
  onApply: (params: AutoDetectParams) => void;
  initialParams?: AutoDetectParams;
}

export interface AutoDetectParams {
  // 最小サイズ
  minWidth: number;
  minHeight: number;
  
  // アスペクト比
  minAspectRatio: number;
  maxAspectRatio: number;
  
  // 面積比
  minAreaRatio: number;
  maxAreaRatio: number;
  
  // サイズの一貫性（中央値の倍率）
  minSizeRatio: number;
  maxSizeRatio: number;
  
  // 位置の一貫性（中央値の倍率）
  minPositionRatio: number;
  maxPositionRatio: number;
  
  // IoU閾値（重複除去）
  iouThreshold: number;
  
  // 規則性スコアの閾値
  regularityThreshold: number;
}

const defaultParams: AutoDetectParams = {
  minWidth: 30,
  minHeight: 20,
  minAspectRatio: 1.0,
  maxAspectRatio: 6.0,
  minAreaRatio: 0.0001,
  maxAreaRatio: 0.03,
  minSizeRatio: 0.3,
  maxSizeRatio: 3.0,
  minPositionRatio: 0.3,
  maxPositionRatio: 4.0,
  iouThreshold: 0.7,
  regularityThreshold: 0.5,
};

export function AutoDetectSettings({ onClose, onApply, initialParams }: AutoDetectSettingsProps) {
  const [params, setParams] = useState<AutoDetectParams>(initialParams || defaultParams);

  const handleChange = (key: keyof AutoDetectParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setParams(defaultParams);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[#e0e0e0]">自動検出パラメータ設定</h3>
          <button
            onClick={onClose}
            className="text-[#707070] hover:text-[#e0e0e0] transition-colors"
          >
            ×
          </button>
        </div>

        <div className="space-y-4">
          {/* 最小サイズ */}
          <div>
            <h4 className="text-sm font-medium text-[#e0e0e0] mb-2">最小サイズ</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最小幅 (px)</label>
                <input
                  type="number"
                  min="10"
                  max="200"
                  value={params.minWidth}
                  onChange={(e) => handleChange('minWidth', parseInt(e.target.value) || 30)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最小高さ (px)</label>
                <input
                  type="number"
                  min="10"
                  max="200"
                  value={params.minHeight}
                  onChange={(e) => handleChange('minHeight', parseInt(e.target.value) || 20)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
            </div>
          </div>

          {/* アスペクト比 */}
          <div>
            <h4 className="text-sm font-medium text-[#e0e0e0] mb-2">アスペクト比（幅/高さ）</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最小アスペクト比</label>
                <input
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.1"
                  value={params.minAspectRatio}
                  onChange={(e) => handleChange('minAspectRatio', parseFloat(e.target.value) || 1.0)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最大アスペクト比</label>
                <input
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.1"
                  value={params.maxAspectRatio}
                  onChange={(e) => handleChange('maxAspectRatio', parseFloat(e.target.value) || 6.0)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
            </div>
          </div>

          {/* 面積比 */}
          <div>
            <h4 className="text-sm font-medium text-[#e0e0e0] mb-2">面積比（画像全体に対する割合）</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最小面積比</label>
                <input
                  type="number"
                  min="0"
                  max="0.1"
                  step="0.0001"
                  value={params.minAreaRatio}
                  onChange={(e) => handleChange('minAreaRatio', parseFloat(e.target.value) || 0.0001)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最大面積比</label>
                <input
                  type="number"
                  min="0"
                  max="0.1"
                  step="0.001"
                  value={params.maxAreaRatio}
                  onChange={(e) => handleChange('maxAreaRatio', parseFloat(e.target.value) || 0.03)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
            </div>
          </div>

          {/* サイズの一貫性 */}
          <div>
            <h4 className="text-sm font-medium text-[#e0e0e0] mb-2">サイズの一貫性（中央値の倍率）</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最小サイズ比</label>
                <input
                  type="number"
                  min="0.1"
                  max="1"
                  step="0.1"
                  value={params.minSizeRatio}
                  onChange={(e) => handleChange('minSizeRatio', parseFloat(e.target.value) || 0.3)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最大サイズ比</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  step="0.1"
                  value={params.maxSizeRatio}
                  onChange={(e) => handleChange('maxSizeRatio', parseFloat(e.target.value) || 3.0)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
            </div>
          </div>

          {/* 位置の一貫性 */}
          <div>
            <h4 className="text-sm font-medium text-[#e0e0e0] mb-2">位置の一貫性（中央値の倍率）</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最小位置比</label>
                <input
                  type="number"
                  min="0.1"
                  max="1"
                  step="0.1"
                  value={params.minPositionRatio}
                  onChange={(e) => handleChange('minPositionRatio', parseFloat(e.target.value) || 0.3)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">最大位置比</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  step="0.1"
                  value={params.maxPositionRatio}
                  onChange={(e) => handleChange('maxPositionRatio', parseFloat(e.target.value) || 4.0)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
            </div>
          </div>

          {/* その他のパラメータ */}
          <div>
            <h4 className="text-sm font-medium text-[#e0e0e0] mb-2">その他のパラメータ</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">IoU閾値（重複除去）</label>
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  value={params.iouThreshold}
                  onChange={(e) => handleChange('iouThreshold', parseFloat(e.target.value) || 0.7)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#a0a0a0] mb-1">規則性スコア閾値</label>
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  value={params.regularityThreshold}
                  onChange={(e) => handleChange('regularityThreshold', parseFloat(e.target.value) || 0.5)}
                  className="w-full px-3 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[#e0e0e0] focus:outline-none focus:border-[#ff764d]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={handleReset}
            className="flex-1 px-4 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
          >
            リセット
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 text-sm bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
          >
            キャンセル
          </button>
          <button
            onClick={() => {
              onApply(params);
              onClose();
            }}
            className="flex-1 px-4 py-2 text-sm bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            適用
          </button>
        </div>
      </div>
    </div>
  );
}

