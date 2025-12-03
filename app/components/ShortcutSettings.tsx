'use client';

import { useState, useEffect } from 'react';
import { useSettingsStore } from '@/app/store/settingsStore';

interface ShortcutDefinition {
  id: string;
  label: string;
  description: string;
  defaultKey: string;
  category: 'navigation' | 'editing' | 'layout' | 'other';
}

const shortcutDefinitions: ShortcutDefinition[] = [
  { id: 'nextImage', label: '次の画像', description: '次の画像に移動', defaultKey: 'arrowright', category: 'navigation' },
  { id: 'prevImage', label: '前の画像', description: '前の画像に移動', defaultKey: 'arrowleft', category: 'navigation' },
  { id: 'saveScore', label: 'スコア保存', description: 'スコアを保存', defaultKey: 'ctrl+s', category: 'editing' },
  { id: 'copyBox', label: '枠をコピー', description: '選択中の枠をコピー', defaultKey: 'ctrl+c', category: 'layout' },
  { id: 'pasteBox', label: '枠を貼り付け', description: 'コピーした枠を貼り付け', defaultKey: 'ctrl+v', category: 'layout' },
  { id: 'deleteBox', label: '枠を削除', description: '選択中の枠を削除', defaultKey: 'delete', category: 'layout' },
  { id: 'rotateLeft', label: '画像を回転（左）', description: '画像を左に90度回転', defaultKey: 'r', category: 'editing' },
  { id: 'rotateRight', label: '画像を回転（右）', description: '画像を右に90度回転', defaultKey: 'shift+r', category: 'editing' },
  { id: 'cancelEdit', label: '編集をキャンセル', description: '選択を解除 / 編集をキャンセル', defaultKey: 'escape', category: 'editing' },
  { id: 'confirmEdit', label: '編集を確定', description: '問番号編集を確定', defaultKey: 'enter', category: 'editing' },
];

const categoryLabels: Record<string, string> = {
  navigation: 'ナビゲーション',
  editing: '編集',
  layout: 'レイアウト',
  other: 'その他',
};

export function ShortcutSettings() {
  const { shortcuts, updateShortcut } = useSettingsStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [capturedKey, setCapturedKey] = useState<string>('');
  const [conflicts, setConflicts] = useState<Record<string, string[]>>({});

  // 競合チェック
  useEffect(() => {
    const newConflicts: Record<string, string[]> = {};
    const keyMap: Record<string, string[]> = {};

    // 各ショートカットのキーをグループ化
    Object.entries(shortcuts).forEach(([action, key]) => {
      const normalizedKey = normalizeKey(key);
      if (!keyMap[normalizedKey]) {
        keyMap[normalizedKey] = [];
      }
      keyMap[normalizedKey].push(action);
    });

    // 競合を検出
    Object.entries(keyMap).forEach(([key, actions]) => {
      if (actions.length > 1) {
        actions.forEach((action) => {
          if (!newConflicts[action]) {
            newConflicts[action] = [];
          }
          newConflicts[action] = actions.filter((a) => a !== action);
        });
      }
    });

    setConflicts(newConflicts);
  }, [shortcuts]);

  // キーを正規化（大文字小文字、修飾キーの順序を統一）
  const normalizeKey = (key: string): string => {
    return key
      .toLowerCase()
      .replace(/\s+/g, '')
      .split('+')
      .sort()
      .join('+');
  };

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

  // キー入力をキャプチャ
  const handleKeyCapture = (e: React.KeyboardEvent, actionId: string) => {
    e.preventDefault();
    e.stopPropagation();

    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push(e.metaKey ? 'cmd' : 'ctrl');
    if (e.shiftKey) parts.push('shift');
    if (e.altKey) parts.push('alt');

    const key = e.key.toLowerCase();
    if (key === 'control' || key === 'meta' || key === 'shift' || key === 'alt') {
      return; // 修飾キーのみの場合は無視
    }

    // 特殊キーの処理
    let keyName = key;
    if (key === 'arrowleft') keyName = 'arrowleft';
    else if (key === 'arrowright') keyName = 'arrowright';
    else if (key === 'arrowup') keyName = 'arrowup';
    else if (key === 'arrowdown') keyName = 'arrowdown';
    else if (key === 'escape' || key === 'esc') keyName = 'escape';
    else if (key === 'enter') keyName = 'enter';
    else if (key === 'delete' || key === 'del') keyName = 'delete';
    else if (key === 'backspace') keyName = 'backspace';
    else if (key === ' ') keyName = 'space';
    else if (key.length === 1) keyName = key;

    parts.push(keyName);
    const newKey = parts.join('+');
    setCapturedKey(newKey);

    // 即座に適用
    updateShortcut(actionId, newKey);
    setEditingId(null);
  };

  // デフォルトにリセット
  const handleReset = (actionId: string, defaultKey: string) => {
    updateShortcut(actionId, defaultKey);
  };

  // すべてリセット
  const handleResetAll = () => {
    if (!window.confirm('すべてのショートカットをデフォルトにリセットしますか？')) {
      return;
    }
    shortcutDefinitions.forEach((def) => {
      updateShortcut(def.id, def.defaultKey);
    });
  };

  // カテゴリごとにグループ化
  const shortcutsByCategory = shortcutDefinitions.reduce((acc, def) => {
    if (!acc[def.category]) {
      acc[def.category] = [];
    }
    acc[def.category].push(def);
    return acc;
  }, {} as Record<string, ShortcutDefinition[]>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-[#e0e0e0] mb-1">キーボードショートカット</h3>
          <p className="text-xs text-[#707070]">
            ショートカットキーをカスタマイズできます。競合するキーは警告が表示されます。
          </p>
        </div>
        <button
          onClick={handleResetAll}
          className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
        >
          すべてリセット
        </button>
      </div>

      <div className="space-y-6">
        {Object.entries(shortcutsByCategory).map(([category, defs]) => (
          <div key={category} className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
            <h4 className="text-sm font-semibold text-[#e0e0e0] mb-3">{categoryLabels[category]}</h4>
            <div className="space-y-2">
              {defs.map((def) => {
                const currentKey = shortcuts[def.id] || def.defaultKey;
                const hasConflict = conflicts[def.id] && conflicts[def.id].length > 0;
                const isEditing = editingId === def.id;

                return (
                  <div
                    key={def.id}
                    className={`flex items-center justify-between p-3 rounded border transition-colors ${
                      hasConflict
                        ? 'bg-red-900/20 border-red-700/50'
                        : isEditing
                        ? 'bg-[#ff764d]/10 border-[#ff764d]'
                        : 'bg-[#1a1a1a] border-[#3a3a3a]'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#e0e0e0]">{def.label}</span>
                        {hasConflict && (
                          <span className="px-1.5 py-0.5 text-[9px] bg-red-700/30 text-red-300 rounded">
                            競合
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#707070] mt-0.5">{def.description}</p>
                      {hasConflict && (
                        <p className="text-xs text-red-400 mt-1">
                          競合: {conflicts[def.id].map((id) => shortcutDefinitions.find((d) => d.id === id)?.label).join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <div className="px-3 py-1.5 bg-[#1a1a1a] border border-[#ff764d] rounded text-xs text-[#e0e0e0] min-w-[120px] text-center">
                            {capturedKey ? formatKey(capturedKey) : 'キーを押してください...'}
                          </div>
                          <button
                            onClick={() => setEditingId(null)}
                            className="px-2 py-1 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#a0a0a0] rounded hover:bg-[#444444] transition-colors"
                          >
                            キャンセル
                          </button>
                        </div>
                      ) : (
                        <>
                          <kbd className="px-3 py-1.5 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-xs text-[#e0e0e0] font-mono min-w-[100px] text-center">
                            {formatKey(currentKey)}
                          </kbd>
                          <button
                            onClick={() => {
                              setEditingId(def.id);
                              setCapturedKey('');
                            }}
                            className="px-2 py-1 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                          >
                            変更
                          </button>
                          {currentKey !== def.defaultKey && (
                            <button
                              onClick={() => handleReset(def.id, def.defaultKey)}
                              className="px-2 py-1 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#707070] rounded hover:bg-[#444444] hover:text-[#a0a0a0] transition-colors"
                              title="デフォルトにリセット"
                            >
                              ↺
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 編集中のキーキャプチャ */}
      {editingId && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center"
          onClick={() => setEditingId(null)}
          onKeyDown={(e) => {
            // Escキーでキャンセル
            if (e.key === 'Escape' || e.key === 'Esc') {
              setEditingId(null);
              setCapturedKey('');
              return;
            }
            handleKeyCapture(e, editingId);
          }}
          tabIndex={-1}
          autoFocus
        >
          <div
            className="bg-[#252525] border border-[#ff764d] rounded-lg p-6 max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-base font-semibold text-[#e0e0e0] mb-2">
              キーを押してください
            </h4>
            <p className="text-sm text-[#a0a0a0] mb-4">
              {shortcutDefinitions.find((d) => d.id === editingId)?.label} の新しいショートカットキーを設定します
            </p>
            <div className="px-4 py-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-center">
              <kbd className="text-lg text-[#e0e0e0] font-mono">
                {capturedKey ? formatKey(capturedKey) : 'キーを押してください...'}
              </kbd>
            </div>
            <p className="text-xs text-[#707070] mt-4 text-center">
              Escキーでキャンセル
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

