'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useAnswerTemplateStore, AnswerTemplate } from '@/app/store/answerTemplateStore';
import { createSimpleTemplate } from '@/app/lib/scoring/autoScore';
import { TemplateAutoGenerator } from './TemplateAutoGenerator';
import { ExcelTemplateManager } from './ExcelTemplateManager';
import { useUserData } from '@/app/hooks/useUserData';

export function AnswerTemplateManager() {
  const { data: session } = useSession();
  const { templates, addTemplate, updateTemplate, deleteTemplate, setCurrentTemplate, currentTemplateId } = useAnswerTemplateStore();
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    answers: '',
    pointsPerQuestion: 1,
  });
  const userId = (session?.user as any)?.id || null;

  const handleCreate = () => {
    if (!formData.name || !formData.answers) {
      alert('テンプレート名と解答を入力してください');
      return;
    }

    const answerLines = formData.answers
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

            const template = createSimpleTemplate(
              formData.name,
              answerLines,
              formData.pointsPerQuestion
            );

            addTemplate({
              ...template,
              description: formData.description || undefined,
              userId: userId || undefined,
            });

    // フォームをリセット
    setFormData({
      name: '',
      description: '',
      answers: '',
      pointsPerQuestion: 1,
    });
    setIsCreating(false);
  };

  const handleDelete = (id: string) => {
    if (confirm('このテンプレートを削除しますか？')) {
      deleteTemplate(id);
    }
  };

  const handleSelect = (id: string) => {
    setCurrentTemplate(id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => setIsCreating(!isCreating)}
            className="px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            {isCreating ? 'キャンセル' : '手動作成'}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4">
          <TemplateAutoGenerator />
        </div>

        <ExcelTemplateManager />
      </div>

      {isCreating && (
        <div className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#e0e0e0]">新しいテンプレート</h3>
          <div>
            <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">テンプレート名 *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] placeholder:text-[#707070] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all text-sm"
              placeholder="例: 数学中間テスト"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">説明</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] placeholder:text-[#707070] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all text-sm"
              placeholder="任意の説明"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">解答（1行に1問） *</label>
            <textarea
              value={formData.answers}
              onChange={(e) => setFormData({ ...formData, answers: e.target.value })}
              className="w-full px-3 py-2 border border-[#3a3a3a] rounded h-48 font-mono bg-[#1a1a1a] text-[#e0e0e0] placeholder:text-[#707070] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all text-sm"
              placeholder="A&#10;B&#10;C&#10;42&#10;東京"
            />
            <p className="text-xs text-[#707070] mt-1">
              1行に1問の解答を入力してください。問題1から順番に並べてください。
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">1問あたりの配点</label>
            <input
              type="number"
              min="1"
              value={formData.pointsPerQuestion}
              onChange={(e) => setFormData({ ...formData, pointsPerQuestion: parseInt(e.target.value) || 1 })}
              className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] focus:outline-none focus:ring-1 focus:ring-[#ff764d] focus:border-[#ff764d] transition-all text-sm"
            />
          </div>
          <button
            onClick={handleCreate}
            className="px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm font-medium"
          >
            作成
          </button>
        </div>
      )}

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-[#e0e0e0]">テンプレート一覧</h3>
        {templates.length === 0 ? (
          <p className="text-sm text-[#707070]">テンプレートがありません。新規作成してください。</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((template) => (
              <div
                key={template.id}
                className={`border rounded p-4 ${
                  currentTemplateId === template.id 
                    ? 'border-[#ff764d] bg-[#ff764d]/10' 
                    : 'border-[#3a3a3a] bg-[#252525]'
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-sm text-[#e0e0e0]">{template.name}</h4>
                    {template.description && (
                      <p className="text-xs text-[#707070] mt-1">{template.description}</p>
                    )}
                  </div>
                  {currentTemplateId === template.id && (
                    <span className="px-2 py-1 bg-[#ff764d] text-white text-[10px] rounded">使用中</span>
                  )}
                </div>
                <div className="text-xs text-[#707070] mb-3 space-y-1">
                  <p>問題数: {template.answers.length}問</p>
                  <p>満点: {template.totalPoints}点</p>
                  <p>作成日: {new Date(template.createdAt).toLocaleDateString('ja-JP')}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSelect(template.id)}
                    className={`px-3 py-1 text-xs rounded transition-colors ${
                      currentTemplateId === template.id
                        ? 'bg-[#ff764d] text-white'
                        : 'bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#444444] hover:border-[#ff764d]'
                    }`}
                  >
                    {currentTemplateId === template.id ? '選択中' : '選択'}
                  </button>
                  <button
                    onClick={() => handleDelete(template.id)}
                    className="px-3 py-1 text-xs bg-[#2d2d2d] border border-[#f87171] text-[#f87171] rounded hover:bg-[#f87171]/10 transition-colors"
                  >
                    削除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

