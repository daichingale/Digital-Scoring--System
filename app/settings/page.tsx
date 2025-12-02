'use client';

import { useSettingsStore } from '@/app/store/settingsStore';
import { useState } from 'react';

export default function SettingsPage() {
  const {
    shortcuts,
    ocrProvider,
    autoOCR,
    imageQuality,
    updateShortcut,
    setOCRProvider,
    setAutoOCR,
    setImageQuality,
  } = useSettingsStore();

  const [editingAction, setEditingAction] = useState<string | null>(null);
  const [tempKey, setTempKey] = useState('');

  const handleStartEdit = (action: string) => {
    setEditingAction(action);
    setTempKey(shortcuts[action] || '');
  };

  const handleSaveShortcut = (action: string) => {
    if (tempKey.trim()) {
      updateShortcut(action, tempKey);
    }
    setEditingAction(null);
    setTempKey('');
  };

  const handleKeyDown = (e: React.KeyboardEvent, action: string) => {
    e.preventDefault();
    const keys: string[] = [];
    if (e.ctrlKey || e.metaKey) keys.push('Ctrl');
    if (e.shiftKey) keys.push('Shift');
    if (e.altKey) keys.push('Alt');
    if (e.key && !['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
      keys.push(e.key);
    }
    const keyString = keys.join('+');
    if (keyString) {
      setTempKey(keyString);
    }
  };

  const shortcutLabels: Record<string, string> = {
    nextImage: '次の画像',
    prevImage: '前の画像',
    saveScore: 'スコア保存',
    deleteImage: '画像削除',
    toggleOCR: 'OCR実行',
    zoomIn: '拡大',
    zoomOut: '縮小',
  };

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">設定</h1>

        <div className="space-y-8">
          {/* OCR設定 */}
          <section className="border rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">OCR設定</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  OCRプロバイダー
                </label>
                <select
                  value={ocrProvider}
                  onChange={(e) =>
                    setOCRProvider(
                      e.target.value as 'tesseract' | 'google-cloud' | 'aws'
                    )
                  }
                  className="w-full px-3 py-2 border rounded"
                >
                  <option value="tesseract">Tesseract.js (クライアントサイド)</option>
                  <option value="google-cloud">Google Cloud Vision API</option>
                  <option value="aws">AWS Textract</option>
                </select>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {ocrProvider === 'tesseract'
                    ? 'オフラインで動作しますが、精度はやや低めです'
                    : '高精度ですが、APIキーの設定が必要です'}
                </p>
              </div>
              <div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoOCR}
                    onChange={(e) => setAutoOCR(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>画像アップロード時に自動でOCRを実行</span>
                </label>
              </div>
            </div>
          </section>

          {/* 画像品質設定 */}
          <section className="border rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">画像品質設定</h2>
            <div>
              <label className="block text-sm font-medium mb-2">
                画像品質
              </label>
              <select
                value={imageQuality}
                onChange={(e) =>
                  setImageQuality(
                    e.target.value as 'low' | 'medium' | 'high'
                  )
                }
                className="w-full px-3 py-2 border rounded"
              >
                <option value="low">低（高速）</option>
                <option value="medium">中（バランス）</option>
                <option value="high">高（高品質）</option>
              </select>
            </div>
          </section>

          {/* ショートカット設定 */}
          <section className="border rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">ショートカット設定</h2>
            <div className="space-y-3">
              {Object.entries(shortcuts).map(([action, key]) => (
                <div
                  key={action}
                  className="flex items-center justify-between p-3 border rounded"
                >
                  <span className="font-medium">
                    {shortcutLabels[action] || action}
                  </span>
                  {editingAction === action ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={tempKey}
                        onChange={(e) => setTempKey(e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, action)}
                        placeholder="キーを押してください"
                        className="px-3 py-1 border rounded w-48"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveShortcut(action)}
                        className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
                      >
                        保存
                      </button>
                      <button
                        onClick={() => {
                          setEditingAction(null);
                          setTempKey('');
                        }}
                        className="px-3 py-1 border rounded"
                      >
                        キャンセル
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-800 border rounded text-sm">
                        {key}
                      </kbd>
                      <button
                        onClick={() => handleStartEdit(action)}
                        className="px-3 py-1 border rounded hover:bg-gray-50 dark:hover:bg-gray-800"
                      >
                        編集
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}


