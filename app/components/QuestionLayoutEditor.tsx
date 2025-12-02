'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { useScoringStore, ScoringImage } from '@/app/store/scoringStore';

interface QuestionBox {
  id: string;
  majorNumber?: number;
  questionNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface QuestionLayoutEditorProps {
  image: ScoringImage;
}

export function QuestionLayoutEditor({ image }: QuestionLayoutEditorProps) {
  const { getCurrentTemplate } = useAnswerTemplateStore();
  const { updateImage } = useScoringStore();
  const [questionBoxes, setQuestionBoxes] = useState<QuestionBox[]>([]);
  const [selectedBox, setSelectedBox] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [previewCrops, setPreviewCrops] = useState<
    Array<{
      id: string;
      majorNumber?: number;
      questionNumber: number;
      imageBase64: string;
    }>
  >([]);
  const template = getCurrentTemplate();

  // テンプレートから初期ボックスを生成
  useEffect(() => {
    if (template && questionBoxes.length === 0) {
      const boxes: QuestionBox[] = template.answers.map((answer, index) => ({
        id: `box-${index}`,
        majorNumber: answer.majorNumber,
        questionNumber: answer.questionNumber,
        x: 50 + (index % 3) * 200,
        y: 50 + Math.floor(index / 3) * 100,
        width: 150,
        height: 80,
      }));
      setQuestionBoxes(boxes);
    }
  }, [template]);

  const handleMouseDown = (e: React.MouseEvent, boxId: string, isResize: boolean = false) => {
    e.stopPropagation();
    const box = questionBoxes.find((b) => b.id === boxId);
    if (!box) return;

    setSelectedBox(boxId);
    setIsDragging(!isResize);
    setIsResizing(isResize);
    setDragStart({
      x: e.clientX - (isResize ? box.width : box.x),
      y: e.clientY - (isResize ? box.height : box.y),
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!selectedBox || (!isDragging && !isResizing)) return;

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left - dragStart.x;
    const y = e.clientY - rect.top - dragStart.y;

    setQuestionBoxes((boxes) =>
      boxes.map((box) => {
        if (box.id !== selectedBox) return box;

        if (isResizing) {
          return {
            ...box,
            width: Math.max(50, x),
            height: Math.max(30, y),
          };
        } else {
          return {
            ...box,
            x: Math.max(0, Math.min(x, rect.width - box.width)),
            y: Math.max(0, Math.min(y, rect.height - box.height)),
          };
        }
      })
    );
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsResizing(false);
  };

  const handleAddBox = () => {
    const newBox: QuestionBox = {
      id: `box-${Date.now()}`,
      questionNumber: questionBoxes.length + 1,
      x: 50,
      y: 50,
      width: 150,
      height: 80,
    };
    setQuestionBoxes([...questionBoxes, newBox]);
    setSelectedBox(newBox.id);
  };

  const handleDeleteBox = (boxId: string) => {
    setQuestionBoxes(questionBoxes.filter((b) => b.id !== boxId));
    if (selectedBox === boxId) {
      setSelectedBox(null);
    }
  };

  // 正規化レイアウトを組み立てる
  const buildNormalizedLayout = () => {
    const container = containerRef.current;
    if (!container) {
      throw new Error('レイアウトの保存に失敗しました（コンテナが見つかりません）');
    }

    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      throw new Error('レイアウトの保存に失敗しました（サイズが取得できません）');
    }

    // 正規化された座標（0〜1）を計算
    const normalizedBoxes = questionBoxes.map((box) => ({
      id: box.id,
      majorNumber: box.majorNumber,
      questionNumber: box.questionNumber,
      xNorm: box.x / rect.width,
      yNorm: box.y / rect.height,
      widthNorm: box.width / rect.width,
      heightNorm: box.height / rect.height,
    }));

    return {
      layoutType: 'question-layout' as const,
      containerSize: {
        width: rect.width,
        height: rect.height,
      },
      normalizedBoxes,
    };
  };

  const handleSaveLayout = () => {
    let payload;
    try {
      payload = buildNormalizedLayout();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'レイアウトの保存に失敗しました');
      return;
    }

    // レイアウト情報を画像に保存（サーバー側でSharpを使って切り出しができるようにする）
    updateImage(image.id, {
      notes: JSON.stringify(payload),
    });
    alert('レイアウトを保存しました（このレイアウトをもとに自動切り出しできます）');
  };

  const handlePreviewCrop = async () => {
    let payload;
    try {
      payload = buildNormalizedLayout();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'レイアウト情報の取得に失敗しました');
      return;
    }

    const formData = new FormData();
    formData.append('image', image.file);
    formData.append('layout', JSON.stringify(payload));

    try {
      const res = await fetch('/api/crop', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || '画像の切り出しに失敗しました');
      }

      const data = await res.json();
      setPreviewCrops(
        (data.crops || []).map((c: any) => ({
          id: c.id,
          majorNumber: c.majorNumber,
          questionNumber: c.questionNumber,
          imageBase64: c.imageBase64 as string,
        })),
      );
    } catch (error) {
      console.error('Crop preview error:', error);
      alert(error instanceof Error ? error.message : '画像の切り出しに失敗しました');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">問題枠設定（百問繚乱形式）</h3>
        <div className="flex gap-2">
          <button
            onClick={handleAddBox}
            className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600"
          >
            枠を追加
          </button>
          <button
            onClick={handlePreviewCrop}
            className="px-3 py-1 bg-sky-500 text-white rounded text-sm hover:bg-sky-600"
          >
            切り出しプレビュー
          </button>
          <button
            onClick={handleSaveLayout}
            className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
          >
            レイアウトを保存
          </button>
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-900">
        <div
          ref={containerRef}
          className="relative"
          style={{ width: '100%', height: '600px', overflow: 'auto' }}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <Image
            src={image.url}
            alt="レイアウト編集"
            fill
            className="object-contain"
            unoptimized
          />

          {questionBoxes.map((box) => {
            const questionLabel = box.majorNumber !== undefined
              ? `大問${box.majorNumber} (${box.questionNumber})`
              : `問${box.questionNumber}`;

            return (
              <div
                key={box.id}
                className={`absolute border-2 ${
                  selectedBox === box.id
                    ? 'border-blue-500 bg-blue-100/50 dark:bg-blue-900/30'
                    : 'border-gray-400 bg-gray-100/50 dark:bg-gray-800/30'
                } cursor-move`}
                style={{
                  left: `${box.x}px`,
                  top: `${box.y}px`,
                  width: `${box.width}px`,
                  height: `${box.height}px`,
                }}
                onMouseDown={(e) => handleMouseDown(e, box.id)}
              >
                <div className="p-1 text-xs font-semibold bg-white/80 dark:bg-gray-900/80">
                  {questionLabel}
                </div>
                <div
                  className="absolute bottom-0 right-0 w-4 h-4 bg-blue-500 cursor-se-resize"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    handleMouseDown(e, box.id, true);
                  }}
                />
                {selectedBox === box.id && (
                  <button
                    onClick={() => handleDeleteBox(box.id)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full text-xs hover:bg-red-600"
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-sm text-gray-600 dark:text-gray-400">
        <p><strong>使い方:</strong></p>
        <ul className="list-disc list-inside mt-1 space-y-1">
          <li>枠をドラッグして移動</li>
          <li>右下のハンドルをドラッグしてサイズ変更</li>
          <li>枠をクリックして選択（削除ボタンが表示されます）</li>
          <li>「枠を追加」で新しい問題枠を追加</li>
        </ul>

        {previewCrops.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="font-semibold text-sm">切り出しプレビュー</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              下のサムネイルは、現在のレイアウト設定をもとに Sharp で自動切り出しした結果です。
            </p>
            <div className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-3 max-h-64 overflow-y-auto border rounded-lg p-2 bg-white dark:bg-gray-900">
              {previewCrops.map((crop) => {
                const label =
                  crop.majorNumber !== undefined
                    ? `大問${crop.majorNumber} (${crop.questionNumber})`
                    : `問${crop.questionNumber}`;
                return (
                  <div key={crop.id} className="space-y-1 text-xs">
                    <div className="aspect-[4/3] overflow-hidden rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex items-center justify-center">
                      <img
                        src={crop.imageBase64}
                        alt={label}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="truncate text-gray-700 dark:text-gray-200">{label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


