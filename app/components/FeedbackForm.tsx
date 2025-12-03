'use client';

import { useState } from 'react';

type FeedbackType = 'bug' | 'feature' | 'question' | 'other';

export function FeedbackForm() {
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState<FeedbackType>('bug');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      alert('フィードバック内容を入力してください');
      return;
    }

    setIsSubmitting(true);
    try {
      // フィードバックをサーバーに送信（実装は後で追加）
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          message: message.trim(),
          userAgent: navigator.userAgent,
          timestamp: new Date().toISOString(),
        }),
      });

      if (response.ok) {
        alert('フィードバックを送信しました。ありがとうございます！');
        setMessage('');
        setIsOpen(false);
      } else {
        throw new Error('送信に失敗しました');
      }
    } catch (error) {
      console.error('Feedback error:', error);
      alert('フィードバックの送信に失敗しました: ' + (error instanceof Error ? error.message : '不明なエラー'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="text-[9px] text-[#707070] hover:text-[#a0a0a0] transition-colors"
        title="フィードバックを送信"
      >
        フィードバック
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
          <h3 className="text-base font-semibold text-[#e0e0e0]">フィードバックを送信</h3>
          <button
            onClick={() => setIsOpen(false)}
            className="text-[#707070] hover:text-[#e0e0e0] text-lg transition-colors"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">種類</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as FeedbackType)}
              className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-sm focus:outline-none focus:ring-1 focus:ring-[#ff764d]"
            >
              <option value="bug">バグレポート</option>
              <option value="feature">機能要望</option>
              <option value="question">質問</option>
              <option value="other">その他</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">内容</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
              className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-sm focus:outline-none focus:ring-1 focus:ring-[#ff764d] resize-none"
              placeholder="フィードバック内容を入力してください..."
            />
          </div>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-2 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] transition-colors"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !message.trim()}
              className="px-4 py-2 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting ? '送信中...' : '送信'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

