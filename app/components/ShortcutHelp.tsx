'use client';

import { useState, useMemo } from 'react';
import { useSettingsStore } from '@/app/store/settingsStore';
import { usePathname } from 'next/navigation';

// キーを表示用にフォーマット
const formatKey = (key: string): string => {
  return key
    .split('+')
    .map((k) => {
      const lower = k.toLowerCase();
      if (lower === 'ctrl') return 'Ctrl';
      if (lower === 'cmd' || lower === 'meta') return 'Cmd';
      if (lower === 'shift') return 'Shift';
      if (lower === 'alt' || lower === 'option') return 'Alt';
      if (lower === 'arrowleft') return '←';
      if (lower === 'arrowright') return '→';
      if (lower === 'arrowup') return '↑';
      if (lower === 'arrowdown') return '↓';
      if (lower === 'escape') return 'Esc';
      if (lower === 'enter') return 'Enter';
      if (lower === 'delete') return 'Delete';
      if (lower === 'backspace') return 'Backspace';
      if (lower === 'space') return 'Space';
      return k.toUpperCase();
    })
    .join(' + ');
};

interface ShortcutDefinition {
  id: string;
  label: string;
  category: 'navigation' | 'editing' | 'layout' | 'other';
  pages?: string[]; // このショートカットが使えるページ（未指定なら全ページ）
}

const shortcutDefinitions: ShortcutDefinition[] = [
  { id: 'nextImage', label: '次の画像', category: 'navigation', pages: ['/scoring'] },
  { id: 'prevImage', label: '前の画像', category: 'navigation', pages: ['/scoring'] },
  { id: 'saveScore', label: 'スコア保存', category: 'editing', pages: ['/scoring'] },
  { id: 'copyBox', label: '枠をコピー', category: 'layout', pages: ['/scoring'] },
  { id: 'pasteBox', label: '枠を貼り付け', category: 'layout', pages: ['/scoring'] },
  { id: 'deleteBox', label: '枠を削除', category: 'layout', pages: ['/scoring'] },
  { id: 'rotateLeft', label: '画像を回転（左）', category: 'editing', pages: ['/scoring'] },
  { id: 'rotateRight', label: '画像を回転（右）', category: 'editing', pages: ['/scoring'] },
  { id: 'cancelEdit', label: '選択を解除 / 編集をキャンセル', category: 'editing', pages: ['/scoring'] },
  { id: 'confirmEdit', label: '問番号編集を確定', category: 'editing', pages: ['/scoring'] },
];

const categoryLabels: Record<string, string> = {
  navigation: 'ナビゲーション',
  editing: '編集',
  layout: 'レイアウト',
  other: 'その他',
};

const pageLabels: Record<string, string> = {
  '/scoring': '採点ページ',
  '/results': '結果ページ',
  '/settings': '設定ページ',
  '/templates': 'テンプレートページ',
  '/': 'トップページ',
};

export function ShortcutHelp() {
  const [isOpen, setIsOpen] = useState(false);
  const { shortcuts } = useSettingsStore();
  const pathname = usePathname();

  // ショートカット一覧を生成（カスタム設定を反映、現在のページで使えるもののみ）
  const shortcutList = useMemo(() => {
    return shortcutDefinitions
      .filter((def) => {
        // ページ指定がない場合は全ページで表示
        if (!def.pages || def.pages.length === 0) return true;
        // 現在のページが指定されている場合は表示
        return def.pages.includes(pathname);
      })
      .map((def) => {
      const key = shortcuts[def.id] || '';
      return {
        key: formatKey(key),
        description: def.label,
        category: def.category,
      };
      })
      .filter((s) => s.key); // キーが設定されているもののみ表示
  }, [shortcuts, pathname]);

  // カテゴリごとにグループ化
  const shortcutsByCategory = useMemo(() => {
    return shortcutList.reduce((acc, shortcut) => {
      if (!acc[shortcut.category]) {
        acc[shortcut.category] = [];
      }
      acc[shortcut.category].push(shortcut);
      return acc;
    }, {} as Record<string, typeof shortcutList>);
  }, [shortcutList]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="px-2 py-1 text-[10px] bg-[#2d2d2d] border border-[#3a3a3a] text-[#a0a0a0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
        title="ショートカット一覧"
      >
        ⌨️
      </button>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setIsOpen(false)}>
      <div
        className="bg-[#252525] border border-[#3a3a3a] rounded-lg p-6 max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
          <h3 className="text-base font-semibold text-[#e0e0e0]">キーボードショートカット</h3>
            {pageLabels[pathname] && (
              <p className="text-xs text-[#707070] mt-0.5">
                {pageLabels[pathname]}で使用可能
              </p>
            )}
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="text-[#707070] hover:text-[#e0e0e0] text-lg transition-colors"
          >
            ×
          </button>
        </div>
        <div className="space-y-4 max-h-96 overflow-y-auto">
          {Object.entries(shortcutsByCategory).map(([category, items]) => (
            <div key={category}>
              <h4 className="text-xs font-semibold text-[#707070] mb-2 uppercase tracking-wide">
                {categoryLabels[category]}
              </h4>
              <div className="space-y-1.5">
                {items.map((shortcut, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 bg-[#1a1a1a] rounded border border-[#3a3a3a]"
                  >
                    <span className="text-xs text-[#a0a0a0]">{shortcut.description}</span>
                    <kbd className="px-2 py-1 bg-[#2d2d2d] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                      {shortcut.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {shortcutList.length === 0 && (
            <p className="text-xs text-[#707070] text-center py-4">
              ショートカットが設定されていません
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

