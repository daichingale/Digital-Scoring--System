'use client';

import { AuthGuard } from '@/app/components/AuthGuard';
import { AnswerTemplateManager } from '@/app/components/AnswerTemplateManager';

function TemplatesPageContent() {
  return (
    <div className="min-h-screen p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">解答テンプレート管理</h1>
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


