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
      {/* トグルタブ */}
      <button
        type="button"
        onClick={toggle}
        className="fixed top-1/2 right-0 z-40 -translate-y-1/2 px-2 py-3 rounded-l bg-blue-600 text-white shadow hover:bg-blue-700 focus:outline-none"
      >
        <span className="flex flex-col items-center text-xs leading-tight">
          <span className="text-lg">{isOpen ? '▶' : '◀'}</span>
          <span>情報</span>
        </span>
      </button>

      {/* サイドバー本体 */}
      <div
        className={`fixed top-0 right-0 z-30 h-full bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700 shadow-lg transform transition-transform duration-200 ease-out`}
        style={{
          width,
          translate: isOpen ? '0' : `${width}px`,
        }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col">
            <span className="text-sm font-semibold">答案情報</span>
            {current && (
              <span className="text-xs text-gray-500 dark:text-gray-400">
                画像ID: {current.id.slice(-6)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={toggle}
            className="text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 text-lg"
          >
            ×
          </button>
        </div>

        {!current ? (
          <div className="p-4 text-sm text-gray-500 dark:text-gray-400">
            画像が選択されていません。
          </div>
        ) : (
          <div className="p-4 space-y-4 text-sm">
            <div>
              <label className="block font-medium mb-1">クラス</label>
              <input
                type="text"
                value={current.className || ''}
                onChange={(e) => handleChange('className', e.target.value)}
                className="w-full px-3 py-2 border rounded bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700"
                placeholder="例: 1年A組"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">番号</label>
              <input
                type="number"
                min={1}
                value={current.studentNumber ?? ''}
                onChange={(e) => handleChange('studentNumber', e.target.value)}
                className="w-full px-3 py-2 border rounded bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700"
                placeholder="例: 12"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">氏名（任意）</label>
              <input
                type="text"
                value={current.studentName || ''}
                onChange={(e) => handleChange('studentName', e.target.value)}
                className="w-full px-3 py-2 border rounded bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700"
                placeholder="例: 山田 太郎"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">テスト名</label>
              <input
                type="text"
                value={current.testName || ''}
                onChange={(e) => handleChange('testName', e.target.value)}
                className="w-full px-3 py-2 border rounded bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700"
                placeholder="例: 数学中間テスト"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">実施日</label>
              <input
                type="date"
                value={current.examDate || ''}
                onChange={(e) => handleChange('examDate', e.target.value)}
                className="w-full px-3 py-2 border rounded bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700"
              />
            </div>

            {typeof current.score === 'number' && (
              <div className="pt-2 mt-2 border-t border-dashed border-gray-200 dark:border-gray-700">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-gray-500 dark:text-gray-400">現在の得点</span>
                  <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                    {current.score} 点
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}





