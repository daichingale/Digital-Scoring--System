'use client';

import { AuthGuard } from '@/app/components/AuthGuard';
import { UserManagement } from '@/app/components/UserManagement';
import { ShortcutHelp } from '@/app/components/ShortcutHelp';
import { HelpModal } from '@/app/components/HelpModal';
import Link from 'next/link';

function UsersPageContent() {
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
            <Link
              href="/settings"
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              ← 設定
            </Link>
            <h1 className="text-base font-semibold text-[#e0e0e0]">ユーザー管理</h1>
          </div>
          <div className="flex gap-1.5 items-center">
            <ShortcutHelp />
            <HelpModal />
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-8">
        <UserManagement />
      </div>
    </div>
  );
}

export default function UsersPage() {
  return (
    <AuthGuard requiredRole="admin">
      <UsersPageContent />
    </AuthGuard>
  );
}


