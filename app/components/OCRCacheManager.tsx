'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  getAllOCRCache,
  deleteOCRCache,
  clearAllOCRCache,
  clearExpiredCache,
  getOCRCacheStats,
  OCRCacheEntry,
} from '@/app/lib/ocr/cache';
import { useSettingsStore } from '@/app/store/settingsStore';

export function OCRCacheManager() {
  const [cacheEntries, setCacheEntries] = useState<OCRCacheEntry[]>([]);
  const [stats, setStats] = useState<{
    total: number;
    expired: number;
    valid: number;
    totalSize: number;
  }>({ total: 0, expired: 0, valid: 0, totalSize: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const { ocrCacheExpiryDays, setOCRCacheExpiryDays } = useSettingsStore();

  // cacheEntriesが常に配列であることを保証するヘルパー関数
  const getSafeCacheEntries = (): OCRCacheEntry[] => {
    if (!Array.isArray(cacheEntries)) {
      console.error('cacheEntries is not an array, resetting to empty array:', cacheEntries);
      return [];
    }
    return cacheEntries;
  };

  // 有効なエントリをメモ化して計算
  const validEntries = useMemo(() => {
    const safeEntries = getSafeCacheEntries();
    return safeEntries.filter((entry): entry is OCRCacheEntry => {
      try {
        return (
          entry !== null &&
          entry !== undefined &&
          typeof entry === 'object' &&
          !Array.isArray(entry) &&
          'imageHash' in entry &&
          'text' in entry &&
          'confidence' in entry &&
          'createdAt' in entry &&
          'expiresAt' in entry &&
          typeof entry.imageHash === 'string' &&
          typeof entry.text === 'string' &&
          typeof entry.confidence === 'number' &&
          typeof entry.createdAt === 'number' &&
          typeof entry.expiresAt === 'number'
        );
      } catch (e) {
        console.warn('Error validating cache entry:', e, entry);
        return false;
      }
    });
  }, [cacheEntries]);

  const loadCache = async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const entries = await getAllOCRCache();
      const cacheStats = await getOCRCacheStats();
      
      // デバッグ: データ形式を確認
      console.log('getAllOCRCache result:', entries, 'isArray:', Array.isArray(entries), 'type:', typeof entries);
      
      // 配列であることを確認し、各エントリの形式を検証
      let validEntries: OCRCacheEntry[] = [];
      if (Array.isArray(entries)) {
        // 各エントリを安全に処理
        for (const entry of entries) {
          try {
            if (
              entry !== null &&
              entry !== undefined &&
              typeof entry === 'object' &&
              !Array.isArray(entry) &&
              'imageHash' in entry &&
              'text' in entry &&
              'confidence' in entry &&
              'createdAt' in entry &&
              'expiresAt' in entry &&
              typeof entry.imageHash === 'string' &&
              typeof entry.text === 'string' &&
              typeof entry.confidence === 'number' &&
              typeof entry.createdAt === 'number' &&
              typeof entry.expiresAt === 'number'
            ) {
              // 新しいオブジェクトを作成して、確実にOCRCacheEntry型にする
              validEntries.push({
                imageHash: String(entry.imageHash),
                text: String(entry.text),
                confidence: Number(entry.confidence),
                annotations: 'annotations' in entry && Array.isArray(entry.annotations) ? entry.annotations : undefined,
                createdAt: Number(entry.createdAt),
                expiresAt: Number(entry.expiresAt),
              });
            } else {
              console.warn('Invalid cache entry structure:', entry);
            }
          } catch (e) {
            console.warn('Error processing cache entry:', e, entry);
          }
        }
      } else {
        console.warn('getAllOCRCache did not return an array:', entries, 'type:', typeof entries);
        setHasError(true);
      }
      
      // 最終的な検証: 配列であることを保証
      if (!Array.isArray(validEntries)) {
        console.error('validEntries is not an array:', validEntries, 'type:', typeof validEntries);
        setHasError(true);
        setCacheEntries([]);
      } else {
        console.log('Setting cacheEntries:', validEntries.length, 'entries');
        // 確実に配列として設定
        setCacheEntries([...validEntries]);
      }
      setStats(cacheStats);
    } catch (error) {
      console.error('Failed to load cache:', error);
      setHasError(true);
      setCacheEntries([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCache();
  }, []);

  const handleDelete = async (imageHash: string) => {
    if (!confirm('このキャッシュエントリを削除しますか？')) return;

    try {
      await deleteOCRCache(imageHash);
      await loadCache();
    } catch (error) {
      console.error('Failed to delete cache:', error);
      alert('キャッシュの削除に失敗しました');
    }
  };

  const handleClearExpired = async () => {
    if (!confirm('期限切れのキャッシュを削除しますか？')) return;

    try {
      const deletedCount = await clearExpiredCache();
      await loadCache();
      alert(`${deletedCount}件の期限切れキャッシュを削除しました`);
    } catch (error) {
      console.error('Failed to clear expired cache:', error);
      alert('期限切れキャッシュの削除に失敗しました');
    }
  };

  const handleClearAll = async () => {
    if (!confirm('すべてのキャッシュを削除しますか？\nこの操作は取り消せません。')) return;

    try {
      await clearAllOCRCache();
      await loadCache();
      alert('すべてのキャッシュを削除しました');
    } catch (error) {
      console.error('Failed to clear all cache:', error);
      alert('キャッシュの削除に失敗しました');
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('ja-JP');
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const isExpired = (entry: OCRCacheEntry) => {
    return entry.expiresAt < Date.now();
  };

  // エラーが発生した場合はエラーメッセージを表示
  if (hasError) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">OCRキャッシュ管理</h3>
          <button
            onClick={loadCache}
            disabled={isLoading}
            className="px-3 py-1.5 bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] text-sm rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-50"
          >
            {isLoading ? '読み込み中...' : '再試行'}
          </button>
        </div>
        <div className="p-4 bg-[#f87171]/20 border border-[#f87171] rounded text-sm text-[#f87171]">
          <p>キャッシュデータの読み込みに失敗しました。</p>
          <p className="text-xs mt-1">「再試行」ボタンをクリックするか、ブラウザの開発者ツールのコンソールを確認してください。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">OCRキャッシュ管理</h3>
        <button
          onClick={loadCache}
          disabled={isLoading}
          className="px-3 py-1.5 bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] text-sm rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-50"
        >
          {isLoading ? '読み込み中...' : '更新'}
        </button>
      </div>

      {/* 統計情報 */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-3">
          <div className="text-[10px] text-[#707070] mb-1">総エントリ数</div>
          <div className="text-lg font-semibold text-[#e0e0e0]">{stats.total}</div>
        </div>
        <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-3">
          <div className="text-[10px] text-[#707070] mb-1">有効</div>
          <div className="text-lg font-semibold text-[#4ade80]">{stats.valid}</div>
        </div>
        <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-3">
          <div className="text-[10px] text-[#707070] mb-1">期限切れ</div>
          <div className="text-lg font-semibold text-[#f87171]">{stats.expired}</div>
        </div>
        <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-3">
          <div className="text-[10px] text-[#707070] mb-1">使用サイズ</div>
          <div className="text-lg font-semibold text-[#e0e0e0]">{formatSize(stats.totalSize)}</div>
        </div>
      </div>

      {/* 有効期限設定 */}
      <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4">
        <label className="block text-sm font-semibold text-[#e0e0e0] mb-2">
          OCRキャッシュの有効期限（日数）
        </label>
        <div className="flex items-center gap-3">
          <input
            type="number"
            min="1"
            max="365"
            value={ocrCacheExpiryDays}
            onChange={(e) => {
              const days = parseInt(e.target.value, 10);
              if (!isNaN(days) && days >= 1 && days <= 365) {
                setOCRCacheExpiryDays(days);
              }
            }}
            className="px-3 py-1.5 bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded text-sm w-24"
          />
          <span className="text-sm text-[#a0a0a0]">日</span>
          <span className="text-xs text-[#707070]">
            （新しいキャッシュエントリに適用されます）
          </span>
        </div>
      </div>

      {/* 操作ボタン */}
      <div className="flex gap-2">
        <button
          onClick={handleClearExpired}
          disabled={stats.expired === 0 || isLoading}
          className="px-4 py-2 bg-[#f87171] text-white text-sm rounded hover:bg-[#ff8181] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          期限切れを削除 ({stats.expired})
        </button>
        <button
          onClick={handleClearAll}
          disabled={stats.total === 0 || isLoading}
          className="px-4 py-2 bg-[#f87171] text-white text-sm rounded hover:bg-[#ff8181] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          すべて削除
        </button>
      </div>

      {/* キャッシュエントリ一覧 */}
      <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded">
        <div className="p-3 border-b border-[#3a3a3a]">
          <h4 className="text-sm font-semibold text-[#e0e0e0]">
            キャッシュエントリ一覧 ({getSafeCacheEntries().length}件)
          </h4>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {validEntries.length === 0 ? (
            <div className="p-4 text-center text-sm text-[#707070]">
              キャッシュエントリがありません
            </div>
          ) : (
            <div className="divide-y divide-[#3a3a3a]">
              {validEntries.map((entry) => {
                // エントリが有効であることを再確認
                if (!entry || typeof entry !== 'object' || !('imageHash' in entry)) {
                  console.warn('Invalid entry in map:', entry);
                  return null;
                }
                return (
                <div
                  key={entry.imageHash}
                  className={`p-3 hover:bg-[#252525] transition-colors ${
                    isExpired(entry) ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <code className="text-[10px] text-[#707070] font-mono truncate">
                          {entry.imageHash}
                        </code>
                        {isExpired(entry) && (
                          <span className="px-1.5 py-0.5 bg-[#f87171]/20 text-[#f87171] text-[9px] rounded">
                            期限切れ
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#a0a0a0] mb-1 line-clamp-2">
                        {entry.text ? (
                          <>
                            {entry.text.substring(0, 100)}
                            {entry.text.length > 100 && '...'}
                          </>
                        ) : (
                          <span className="text-[#707070]">（テキストなし）</span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-[10px] text-[#707070]">
                        <span>作成: {entry.createdAt ? formatDate(entry.createdAt) : '不明'}</span>
                        <span>期限: {entry.expiresAt ? formatDate(entry.expiresAt) : '不明'}</span>
                        <span>信頼度: {typeof entry.confidence === 'number' ? entry.confidence.toFixed(1) : 'N/A'}%</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(entry.imageHash)}
                      className="px-2 py-1 bg-[#f87171] text-white text-[10px] rounded hover:bg-[#ff8181] transition-colors flex-shrink-0"
                    >
                      削除
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

