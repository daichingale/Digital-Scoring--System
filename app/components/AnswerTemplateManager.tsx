'use client';

import { useState } from 'react';
import { useAnswerTemplateStore, AnswerTemplate } from '@/app/store/answerTemplateStore';
import { createSimpleTemplate } from '@/app/lib/scoring/autoScore';
import { TemplateAutoGenerator } from './TemplateAutoGenerator';
import { ExcelTemplateManager } from './ExcelTemplateManager';

export function AnswerTemplateManager() {
  const { templates, addTemplate, updateTemplate, deleteTemplate, setCurrentTemplate, currentTemplateId } = useAnswerTemplateStore();
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    answers: '',
    pointsPerQuestion: 1,
  });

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
        <h2 className="text-2xl font-bold">解答テンプレート管理</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setIsCreating(!isCreating)}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            {isCreating ? 'キャンセル' : '手動作成'}
          </button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="border rounded-lg p-6">
          <TemplateAutoGenerator />
        </div>

        <ExcelTemplateManager />
      </div>

      {isCreating && (
        <div className="border rounded-lg p-6 space-y-4">
          <h3 className="text-xl font-semibold">新しいテンプレート</h3>
          <div>
            <label className="block text-sm font-medium mb-1">テンプレート名 *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border rounded"
              placeholder="例: 数学中間テスト"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">説明</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border rounded"
              placeholder="任意の説明"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">解答（1行に1問） *</label>
            <textarea
              value={formData.answers}
              onChange={(e) => setFormData({ ...formData, answers: e.target.value })}
              className="w-full px-3 py-2 border rounded h-48 font-mono"
              placeholder="A&#10;B&#10;C&#10;42&#10;東京"
            />
            <p className="text-sm text-gray-600 mt-1">
              1行に1問の解答を入力してください。問題1から順番に並べてください。
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">1問あたりの配点</label>
            <input
              type="number"
              min="1"
              value={formData.pointsPerQuestion}
              onChange={(e) => setFormData({ ...formData, pointsPerQuestion: parseInt(e.target.value) || 1 })}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
          <button
            onClick={handleCreate}
            className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
          >
            作成
          </button>
        </div>
      )}

      <div className="space-y-4">
        <h3 className="text-xl font-semibold">テンプレート一覧</h3>
        {templates.length === 0 ? (
          <p className="text-gray-600">テンプレートがありません。新規作成してください。</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((template) => (
              <div
                key={template.id}
                className={`border rounded-lg p-4 ${
                  currentTemplateId === template.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : ''
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-lg">{template.name}</h4>
                    {template.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-400">{template.description}</p>
                    )}
                  </div>
                  {currentTemplateId === template.id && (
                    <span className="px-2 py-1 bg-blue-500 text-white text-xs rounded">使用中</span>
                  )}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  <p>問題数: {template.answers.length}問</p>
                  <p>満点: {template.totalPoints}点</p>
                  <p>作成日: {new Date(template.createdAt).toLocaleDateString('ja-JP')}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSelect(template.id)}
                    className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
                  >
                    {currentTemplateId === template.id ? '選択中' : '選択'}
                  </button>
                  <button
                    onClick={() => handleDelete(template.id)}
                    className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-sm"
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

