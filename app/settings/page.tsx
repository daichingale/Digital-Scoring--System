'use client';

import { useSession } from 'next-auth/react';
import { AuthGuard } from '@/app/components/AuthGuard';
import { BackupManager } from '@/app/components/BackupManager';
import { ShortcutSettingsModal } from '@/app/components/ShortcutSettingsModal';
import { ShortcutHelp } from '@/app/components/ShortcutHelp';
import { HelpModal } from '@/app/components/HelpModal';
import { OCRCacheManager } from '@/app/components/OCRCacheManager';
import Link from 'next/link';
import { useState } from 'react';

function SettingsPageContent() {
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === 'admin';
  const [isShortcutModalOpen, setIsShortcutModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0]">
      {/* ヘッダー */}
      <div className="sticky top-0 z-50 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-full mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              ← トップ
            </Link>
            <h1 className="text-base font-semibold text-[#e0e0e0]">設定</h1>
          </div>
          <div className="flex gap-1.5 items-center">
            <ShortcutHelp />
            <HelpModal />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#3a3a3a] pb-4">
            <h2 className="text-2xl font-bold">設定</h2>
            <Link
              href="/scoring"
              className="inline-flex items-center px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm font-medium"
            >
              採点ページへ →
            </Link>
          </div>
          
          {/* ユーザー管理（管理者のみ） */}
          {isAdmin && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#e0e0e0]">ユーザー管理</h3>
                <Link
                  href="/settings/users"
                  className="text-sm text-[#ff764d] hover:text-[#ff8c6b] transition-colors"
                >
                  詳細を見る →
                </Link>
              </div>
              <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
                <p className="text-sm text-[#a0a0a0] mb-3">
                  ユーザーの作成、編集、削除、ロール管理ができます。
                </p>
                <Link
                  href="/settings/users"
                  className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm font-medium"
                >
                  ユーザー管理ページへ
                </Link>
              </div>
            </section>
          )}

          {/* ショートカット設定 */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#e0e0e0]">キーボードショートカット</h3>
            </div>
            <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
              <p className="text-sm text-[#a0a0a0] mb-3">
                ショートカットキーをカスタマイズできます。
              </p>
              <button
                onClick={() => setIsShortcutModalOpen(true)}
                className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm font-medium"
              >
                ショートカット設定を開く
              </button>
            </div>
          </section>

          {/* データバックアップ */}
          <section>
            <BackupManager />
          </section>

          {/* OCRキャッシュ管理 */}
          <section className="space-y-4">
            <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
              <h3 className="text-lg font-semibold text-[#e0e0e0] mb-2">OCRキャッシュ管理</h3>
              <p className="text-sm text-[#a0a0a0]">
                OCRキャッシュ管理機能は一時的に無効化されています。
              </p>
              <p className="text-xs text-[#707070] mt-2">
                エラーが発生していたため、一時的に無効化しています。
              </p>
            </div>
            {/* <OCRCacheManager /> */}
          </section>

          {/* クイックアクション */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-[#e0e0e0]">クイックアクション</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <Link
                href="/scoring"
                className="p-4 bg-[#252525] border border-[#3a3a3a] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-[#e0e0e0] mb-1">採点ページ</h4>
                    <p className="text-xs text-[#707070]">画像をアップロードして採点を開始</p>
                  </div>
                  <span className="text-[#ff764d] text-lg">→</span>
                </div>
              </Link>
              <Link
                href="/templates"
                className="p-4 bg-[#252525] border border-[#3a3a3a] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-[#e0e0e0] mb-1">解答テンプレート</h4>
                    <p className="text-xs text-[#707070]">解答テンプレートの作成・管理</p>
                  </div>
                  <span className="text-[#ff764d] text-lg">→</span>
                </div>
              </Link>
              <Link
                href="/results"
                className="p-4 bg-[#252525] border border-[#3a3a3a] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-[#e0e0e0] mb-1">採点結果一覧</h4>
                    <p className="text-xs text-[#707070]">過去の採点結果を確認・エクスポート</p>
                  </div>
                  <span className="text-[#ff764d] text-lg">→</span>
                </div>
              </Link>
              <Link
                href="/"
                className="p-4 bg-[#252525] border border-[#3a3a3a] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-[#e0e0e0] mb-1">トップページ</h4>
                    <p className="text-xs text-[#707070]">システムの概要と使い方</p>
                  </div>
                  <span className="text-[#ff764d] text-lg">→</span>
                </div>
              </Link>
            </div>
            <div className="mt-4 p-3 bg-[#1a2a1a] border border-[#4ade80]/30 rounded">
              <p className="text-xs text-[#a0a0a0]">
                <span className="text-[#4ade80] font-semibold">✓</span> 採点途中でも、同じブラウザタブ内でのページ遷移では画像データは保持されます。
                <br />
                <span className="text-[#f87171] font-semibold">⚠</span> ただし、ブラウザをリロードしたりタブを閉じると、アップロードした画像は失われます。採点結果は「採点結果一覧」に保存されるため、そちらから確認できます。
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* ショートカット設定モーダル */}
      <ShortcutSettingsModal
        isOpen={isShortcutModalOpen}
        onClose={() => setIsShortcutModalOpen(false)}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AuthGuard>
      <SettingsPageContent />
    </AuthGuard>
  );
}
