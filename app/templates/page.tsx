'use client';

import Link from 'next/link';
import { AuthGuard } from '@/app/components/AuthGuard';
import { AnswerTemplateManager } from '@/app/components/AnswerTemplateManager';
import { ShortcutHelp } from '@/app/components/ShortcutHelp';
import { FeedbackForm } from '@/app/components/FeedbackForm';
import { HelpModal } from '@/app/components/HelpModal';

function TemplatesPageContent() {
  return (
    <div className="min-h-screen bg-[#1a1a1a]">
      {/* 上部ヘッダー - Ableton Live風 */}
      <div className="sticky top-0 z-50 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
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
                      設定
                    </Link>
                    <h1 className="text-base font-semibold text-[#e0e0e0]">解答テンプレート管理</h1>
                  </div>
                  <div className="flex gap-1.5 items-center">
                    <ShortcutHelp />
                    <HelpModal />
                  </div>
        </div>
      </div>

      {/* メインコンテンツ */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <AnswerTemplateManager />
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  return (
    <AuthGuard>
      <TemplatesPageContent />
    </AuthGuard>
  );
}


