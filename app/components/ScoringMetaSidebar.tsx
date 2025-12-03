'use client';

import { useState, useMemo } from 'react';
import { useScoringStore } from '@/app/store/scoringStore';

export function ScoringMetaSidebar() {
  const { images, currentImageId, updateImage } = useScoringStore();
  const [isOpen, setIsOpen] = useState(false);

  const current = useMemo(
    () => images.find((img) => img.id === currentImageId) || null,
    [images, currentImageId]
  );

  const handleChange = (field: 'className' | 'studentNumber' | 'studentName' | 'testName' | 'examDate', value: string) => {
    if (!current) return;

    let parsed: any = value;
    if (field === 'studentNumber') {
      const num = Number(value);
      parsed = isNaN(num) ? undefined : num;
    }

    updateImage(current.id, {
      [field]: value === '' && field !== 'studentNumber' ? undefined : parsed,
    } as any);
  };

  const toggle = () => setIsOpen((prev) => !prev);

  // サイドバーの幅
  const width = 320;

  return (
    <>
      {/* トグルタブ - Ableton Live風 */}
      <button
        type="button"
        onClick={toggle}
        className="fixed top-1/2 right-0 z-40 -translate-y-1/2 px-2 py-3 rounded-l bg-[#ff764d] text-white border border-[#3a3a3a] border-r-0 shadow-lg hover:bg-[#ff8c6b] focus:outline-none transition-colors"
      >
        <span className="flex flex-col items-center text-xs leading-tight font-semibold">
          <span className="text-lg">{isOpen ? '▶' : '◀'}</span>
          <span>情報</span>
        </span>
      </button>

      {/* サイドバー本体 - Ableton Live風 */}
      <div
        className={`fixed top-0 right-0 z-30 h-full bg-[#252525] border-l border-[#3a3a3a] shadow-lg transform transition-transform duration-200 ease-out flex flex-col`}
        style={{
          width,
          translate: isOpen ? '0' : `${width}px`,
        }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3a3a3a] flex-shrink-0">
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-[#e0e0e0]">答案情報</span>
            {current && (
              <span className="text-xs text-[#707070]">
                画像ID: {current.id.slice(-6)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={toggle}
            className="text-[#707070] hover:text-[#e0e0e0] text-lg transition-colors"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {!current ? (
            <div className="p-4 text-sm text-[#707070]">
              画像が選択されていません。
            </div>
          ) : (
            <div className="p-4 space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">クラス</label>
              <input
                type="text"
                value={current.className || ''}
                onChange={(e) => handleChange('className', e.target.value)}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] placeholder:text-[#707070] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                placeholder="例: 1年A組"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">番号</label>
              <input
                type="number"
                min={1}
                value={current.studentNumber ?? ''}
                onChange={(e) => handleChange('studentNumber', e.target.value)}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] placeholder:text-[#707070] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                placeholder="例: 12"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">氏名（任意）</label>
              <input
                type="text"
                value={current.studentName || ''}
                onChange={(e) => handleChange('studentName', e.target.value)}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] placeholder:text-[#707070] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                placeholder="例: 山田 太郎"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">テスト名</label>
              <input
                type="text"
                value={current.testName || ''}
                onChange={(e) => handleChange('testName', e.target.value)}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] placeholder:text-[#707070] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
                placeholder="例: 数学中間テスト"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">実施日</label>
              <input
                type="date"
                value={current.examDate || ''}
                onChange={(e) => handleChange('examDate', e.target.value)}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all"
              />
            </div>

            {typeof current.score === 'number' && (
              <div className="pt-2 mt-2 border-t border-dashed border-[#3a3a3a]">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#707070]">現在の得点</span>
                  <span className="text-lg font-bold text-[#ff764d]">
                    {current.score} 点
                  </span>
                </div>
              </div>
            )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}





