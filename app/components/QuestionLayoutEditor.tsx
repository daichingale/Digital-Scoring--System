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
  const [selectedBoxes, setSelectedBoxes] = useState<Set<string>>(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [isAutoDetecting, setIsAutoDetecting] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{ x: number; y: number } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{ x: number; y: number } | null>(null);
  const [isCreatingBox, setIsCreatingBox] = useState(false);
  const [creatingBoxStart, setCreatingBoxStart] = useState<{ x: number; y: number } | null>(null);
  const [editingBoxId, setEditingBoxId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string>('');
  const [editingError, setEditingError] = useState<string>('');
  const [copiedBoxes, setCopiedBoxes] = useState<QuestionBox[]>([]);
  const [pasteOffset, setPasteOffset] = useState({ x: 0, y: 0 });
  const lastClickTimeRef = useRef<number>(0);
  const lastClickPositionRef = useRef<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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
    // 問番号編集中の場合はドラッグを無効化
    if (editingBoxId) return;
    
    const box = questionBoxes.find((b) => b.id === boxId);
    if (!box) return;

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    
    // 複数選択時は、選択中の枠を追加/削除
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      setSelectedBoxes((prev) => {
        const next = new Set(prev);
        if (next.has(boxId)) {
          next.delete(boxId);
          if (next.size === 0) {
            setSelectedBox(null);
          }
        } else {
          next.add(boxId);
          setSelectedBox(boxId);
        }
        return next;
      });
      return;
    }
    
    // 複数選択時は、選択中の枠の一つを基準に移動
    if (selectedBoxes.has(boxId) && selectedBoxes.size > 1 && !isResize) {
      setSelectedBox(boxId);
      setIsDragging(true);
      setIsResizing(false);
      
      const containerX = e.clientX - rect.left;
      const containerY = e.clientY - rect.top;
      
      // 基準枠の左上からの相対位置を記録
      setDragStart({
        x: containerX - box.x,
        y: containerY - box.y,
      });
      return;
    }
    
    setSelectedBox(boxId);
    setSelectedBoxes(new Set([boxId]));
    setIsDragging(!isResize);
    setIsResizing(isResize);
    
    // コンテナの相対座標で計算
    const containerX = e.clientX - rect.left;
    const containerY = e.clientY - rect.top;
    
    if (isResize) {
      // リサイズ時は、リサイズハンドルの位置（右下）からの相対位置を記録
      setDragStart({
        x: containerX - (box.x + box.width),
        y: containerY - (box.y + box.height),
      });
    } else {
      // ドラッグ時は、枠の左上からの相対位置を記録
      setDragStart({
        x: containerX - box.x,
        y: containerY - box.y,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const containerX = e.clientX - rect.left;
    const containerY = e.clientY - rect.top;

    // 枠作成中（リサイズモードでサイズを調整）
    if (isCreatingBox && selectedBox) {
      const creatingBox = questionBoxes.find((b) => b.id === selectedBox);
      if (creatingBox) {
        const newWidth = Math.max(10, containerX - creatingBox.x);
        const newHeight = Math.max(8, containerY - creatingBox.y);
        
        setQuestionBoxes((boxes) =>
          boxes.map((box) =>
            box.id === selectedBox
              ? { ...box, width: newWidth, height: newHeight }
              : box
          )
        );
      }
      return;
    }

    // 矩形選択中
    if (isSelecting && selectionStart) {
      setSelectionEnd({ x: containerX, y: containerY });
      return;
    }

    // 複数選択時の移動
    if (selectedBoxes.size > 1 && isDragging && !isResizing) {
      // 基準枠（selectedBox）の位置を基準に移動
      const baseBox = questionBoxes.find((b) => b.id === selectedBox);
      if (baseBox) {
        const newBaseX = containerX - dragStart.x;
        const newBaseY = containerY - dragStart.y;
        const deltaX = newBaseX - baseBox.x;
        const deltaY = newBaseY - baseBox.y;

        setQuestionBoxes((boxes) =>
          boxes.map((box) => {
            if (!selectedBoxes.has(box.id)) return box;
            
            const newX = Math.max(0, Math.min(box.x + deltaX, rect.width - box.width));
            const newY = Math.max(0, Math.min(box.y + deltaY, rect.height - box.height));
            
            return {
              ...box,
              x: newX,
              y: newY,
            };
          })
        );
      }
      return;
    }

    // 単一選択時の移動・リサイズ
    if (!selectedBox || (!isDragging && !isResizing)) return;

    const x = containerX - dragStart.x;
    const y = containerY - dragStart.y;

    setQuestionBoxes((boxes) =>
      boxes.map((box) => {
        if (box.id !== selectedBox) return box;

        if (isResizing) {
          // リサイズ時は、リサイズハンドル（右下）の現在位置から新しいサイズを計算
          const newWidth = Math.max(10, x - box.x);
          const newHeight = Math.max(8, y - box.y);
          return {
            ...box,
            width: newWidth,
            height: newHeight,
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
    
    // 枠作成を確定（リサイズ終了）
    if (isCreatingBox && selectedBox) {
      const creatingBox = questionBoxes.find((b) => b.id === selectedBox);
      if (creatingBox) {
        // 最小サイズチェック（10x8px以上）
        if (creatingBox.width >= 10 && creatingBox.height >= 8) {
          // 通常のIDに変更（作成確定）
          const finalId = `box-${Date.now()}`;
          setQuestionBoxes((boxes) =>
            boxes.map((box) =>
              box.id === selectedBox ? { ...box, id: finalId } : box
            )
          );
          setSelectedBox(finalId);
          setSelectedBoxes(new Set([finalId]));
        } else {
          // 最小サイズ未満の場合は削除
          setQuestionBoxes(questionBoxes.filter((b) => b.id !== selectedBox));
          setSelectedBox(null);
          setSelectedBoxes(new Set());
        }
      }
      
      setIsCreatingBox(false);
      setIsResizing(false);
      setCreatingBoxStart(null);
      return;
    }
    
    // 矩形選択を確定
    if (isSelecting && selectionStart && selectionEnd) {
      const minX = Math.min(selectionStart.x, selectionEnd.x);
      const maxX = Math.max(selectionStart.x, selectionEnd.x);
      const minY = Math.min(selectionStart.y, selectionEnd.y);
      const maxY = Math.max(selectionStart.y, selectionEnd.y);
      
      const boxesInSelection = questionBoxes.filter((box) => {
        const boxCenterX = box.x + box.width / 2;
        const boxCenterY = box.y + box.height / 2;
        return (
          boxCenterX >= minX &&
          boxCenterX <= maxX &&
          boxCenterY >= minY &&
          boxCenterY <= maxY
        );
      });
      
      if (boxesInSelection.length > 0) {
        const selectedIds = new Set(boxesInSelection.map((b) => b.id));
        setSelectedBoxes(selectedIds);
        setSelectedBox(boxesInSelection[0].id);
      } else {
        setSelectedBoxes(new Set());
        setSelectedBox(null);
      }
      
      setIsSelecting(false);
      setSelectionStart(null);
      setSelectionEnd(null);
    }
  };

  const handleAddBox = (x?: number, y?: number) => {
    const container = containerRef.current;
    const defaultX = x ?? 50;
    const defaultY = y ?? 50;
    
    // 次の問番号を決定（重複を避ける）
    const maxNumber = questionBoxes.length > 0
      ? Math.max(...questionBoxes.map((b) => b.questionNumber))
      : 0;
    
    const newBox: QuestionBox = {
      id: `box-${Date.now()}`,
      questionNumber: maxNumber + 1,
      x: defaultX,
      y: defaultY,
      width: 100,
      height: 40,
    };
    setQuestionBoxes([...questionBoxes, newBox]);
    setSelectedBox(newBox.id);
  };

  // ダブルクリック検知で枠作成を開始（2回目のクリックが押された時点で小さな枠を生成）
  const handleDoubleClickStart = (x: number, y: number) => {
    // 編集中やドラッグ中は無視
    if (editingBoxId || isDragging || isResizing || isSelecting) return;

    // クリック位置が既存の枠の上かチェック
    const clickedOnBox = questionBoxes.some((box) => {
      return (
        x >= box.x &&
        x <= box.x + box.width &&
        y >= box.y &&
        y <= box.y + box.height
      );
    });

    // 既存の枠の上でなければ小さな枠を即座に生成
    if (!clickedOnBox) {
      const maxNumber = questionBoxes.length > 0
        ? Math.max(...questionBoxes.map((b) => b.questionNumber))
        : 0;
      
      const initialWidth = 100;
      const initialHeight = 40;
      
      // クリック位置を左上端にする
      const newBox: QuestionBox = {
        id: `box-creating-${Date.now()}`,
        questionNumber: maxNumber + 1,
        x: x,
        y: y,
        width: initialWidth,
        height: initialHeight,
      };
      
      setQuestionBoxes([...questionBoxes, newBox]);
      setSelectedBox(newBox.id);
      setSelectedBoxes(new Set([newBox.id]));
      setIsCreatingBox(true);
      setCreatingBoxStart({ x: newBox.x, y: newBox.y });
      
      // ドラッグ開始位置を記録（リサイズ用）
      setDragStart({
        x: x - newBox.x,
        y: y - newBox.y,
      });
      setIsResizing(true);
      
      // 矩形選択を開始しないようにする
      return true;
    }
    return false;
  };

  const handleDeleteBox = (boxId?: string) => {
    // 複数選択時は一括削除
    if (selectedBoxes.size > 1) {
      const idsToDelete = boxId ? [boxId] : Array.from(selectedBoxes);
      setQuestionBoxes(questionBoxes.filter((b) => !idsToDelete.includes(b.id)));
      setSelectedBoxes(new Set());
      setSelectedBox(null);
    } else {
      // 単一削除
      const targetId = boxId || selectedBox;
      if (!targetId) return;
      
      setQuestionBoxes(questionBoxes.filter((b) => b.id !== targetId));
      if (selectedBox === targetId) {
        setSelectedBox(null);
      }
      setSelectedBoxes(new Set());
    }
    // 問番号の再割り当ては「問番号を再割り当て」ボタンから手動で実行
  };

  // 問番号を再割り当て（左上から横列順）
  const renumberBoxes = () => {
    const sorted = [...questionBoxes].sort((a, b) => {
      const yDiff = a.y - b.y;
      if (Math.abs(yDiff) > 20) {
        return yDiff;
      }
      return a.x - b.x;
    });
    // 重複を避けながら番号を割り当て
    const usedNumbers = new Set<number>();
    const renumbered = sorted.map((box, index) => {
      let num = index + 1;
      // 既に使用されている番号の場合は次の番号を探す
      while (usedNumbers.has(num)) {
        num++;
      }
      usedNumbers.add(num);
      return {
        ...box,
        questionNumber: num,
      };
    });
    setQuestionBoxes(renumbered);
  };

  // 問番号編集を開始（ダブルクリック）
  const handleDoubleClick = (boxId: string) => {
    const box = questionBoxes.find((b) => b.id === boxId);
    if (!box) return;
    setEditingBoxId(boxId);
    setEditingValue(box.questionNumber.toString());
    setEditingError(''); // エラーをクリア
    // 次のフレームでフォーカス（React の状態更新を待つ）
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  };

  // 問番号編集を確定（Enter）
  const handleQuestionNumberConfirm = (boxId: string, skipValidation: boolean = false) => {
    const num = parseInt(editingValue, 10);
    if (isNaN(num) || num < 1) {
      // 無効な値の場合は元に戻す
      const box = questionBoxes.find((b) => b.id === boxId);
      if (box) {
        setEditingValue(box.questionNumber.toString());
        setEditingError('');
      }
      // 無効な値の場合は編集モードを維持しない（キャンセル扱い）
      if (!skipValidation) {
        setEditingBoxId(null);
        setEditingValue('');
        setEditingError('');
      }
      return;
    }

    // 重複チェック
    const isDuplicate = questionBoxes.some(
      (box) => box.id !== boxId && box.questionNumber === num
    );
    if (isDuplicate) {
      setEditingError(`問番号 ${num} は既に使用されています`);
      // 編集モードは維持（ユーザーが修正できるように）
      return;
    }

    // バリデーション成功
    setQuestionBoxes(
      questionBoxes.map((box) =>
        box.id === boxId ? { ...box, questionNumber: num } : box
      )
    );
    setEditingBoxId(null);
    setEditingValue('');
    setEditingError('');
  };

  // 問番号編集をキャンセル（Esc）
  const handleQuestionNumberCancel = () => {
    setEditingBoxId(null);
    setEditingValue('');
    setEditingError('');
  };

  // コピー処理
  const handleCopy = () => {
    if (selectedBoxes.size === 0) return;
    
    const boxesToCopy = questionBoxes.filter((box) => selectedBoxes.has(box.id));
    setCopiedBoxes(boxesToCopy);
    // コピー時に貼り付けオフセットをリセット
    setPasteOffset({ x: 0, y: 0 });
  };

  // 貼り付け処理
  const handlePaste = () => {
    if (copiedBoxes.length === 0) return;

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    
    // 最大番号を取得
    const maxNumber = questionBoxes.length > 0
      ? Math.max(...questionBoxes.map((b) => b.questionNumber))
      : 0;

    // 複製する枠を作成（連続貼り付けのたびに位置をずらす）
    const baseOffsetX = 20;
    const baseOffsetY = 20;
    let newOffsetX = pasteOffset.x + baseOffsetX;
    let newOffsetY = pasteOffset.y + baseOffsetY;
    
    // コピーした枠の最小X/Y座標と最大X/Y座標を取得
    const minOriginalX = Math.min(...copiedBoxes.map((b) => b.x));
    const minOriginalY = Math.min(...copiedBoxes.map((b) => b.y));
    const maxOriginalX = Math.max(...copiedBoxes.map((b) => b.x + b.width));
    const maxOriginalY = Math.max(...copiedBoxes.map((b) => b.y + b.height));
    const copiedWidth = maxOriginalX - minOriginalX;
    const copiedHeight = maxOriginalY - minOriginalY;
    
    // 新しい位置が画面外に出るかチェック
    const newMinX = minOriginalX + newOffsetX;
    const newMinY = minOriginalY + newOffsetY;
    const newMaxX = newMinX + copiedWidth;
    const newMaxY = newMinY + copiedHeight;
    
    // 画面外に出る場合は、画面内に収まるように調整
    let needsReset = false;
    if (newMaxX > rect.width || newMaxY > rect.height || newMinX < 0 || newMinY < 0) {
      // 画面内に収まる範囲で最大限ずらす
      const maxPossibleOffsetX = rect.width - copiedWidth - minOriginalX - 10; // 10pxのマージン
      const maxPossibleOffsetY = rect.height - copiedHeight - minOriginalY - 10;
      
      if (newOffsetX > maxPossibleOffsetX || newOffsetY > maxPossibleOffsetY || newMinX < 0 || newMinY < 0) {
        // 画面内に収まらない場合は、左上（10, 10）から配置
        newOffsetX = 10 - minOriginalX;
        newOffsetY = 10 - minOriginalY;
        needsReset = true;
      } else {
        // 画面内に収まる範囲で調整
        newOffsetX = Math.max(10 - minOriginalX, Math.min(newOffsetX, maxPossibleOffsetX));
        newOffsetY = Math.max(10 - minOriginalY, Math.min(newOffsetY, maxPossibleOffsetY));
      }
    }
    
    // オフセットを更新（リセットが必要な場合は0に）
    if (needsReset) {
      setPasteOffset({ x: 0, y: 0 });
    } else {
      setPasteOffset({ x: newOffsetX, y: newOffsetY });
    }
    
    const newBoxes: QuestionBox[] = copiedBoxes.map((box, index) => {
      const newId = `box-${Date.now()}-${index}`;
      const newX = box.x + newOffsetX;
      const newY = box.y + newOffsetY;
      
      // 最終的な位置が画面内に収まるように調整（個別の枠が画面外に出ないように）
      const finalX = Math.max(0, Math.min(newX, rect.width - box.width));
      const finalY = Math.max(0, Math.min(newY, rect.height - box.height));
      
      return {
        ...box,
        id: newId,
        x: finalX,
        y: finalY,
        questionNumber: maxNumber + index + 1,
      };
    });

    setQuestionBoxes([...questionBoxes, ...newBoxes]);
    
    // 複製した枠を選択状態にする
    const newSelectedIds = new Set(newBoxes.map((b) => b.id));
    setSelectedBoxes(newSelectedIds);
    setSelectedBox(newBoxes[0].id);
  };

  // キーボードショートカット
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 問番号編集中は無効化
      if (editingBoxId) return;
      
      // Ctrl+C: コピー
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        e.preventDefault();
        handleCopy();
        return;
      }
      
      // Ctrl+V: 貼り付け
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        e.preventDefault();
        handlePaste();
        return;
      }
      
      if (!selectedBox && selectedBoxes.size === 0) return;

      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const step = e.shiftKey ? 10 : 1; // Shiftキーで10px移動

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        // 複数選択時は一括削除
        if (selectedBoxes.size > 1) {
          handleDeleteBox();
        } else {
          handleDeleteBox(selectedBox);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (selectedBoxes.size > 1) {
          // 複数選択時は一括移動
          setQuestionBoxes(
            questionBoxes.map((box) =>
              selectedBoxes.has(box.id)
                ? { ...box, x: Math.max(0, box.x - step) }
                : box
            )
          );
        } else if (selectedBox) {
          setQuestionBoxes(
            questionBoxes.map((box) =>
              box.id === selectedBox
                ? { ...box, x: Math.max(0, box.x - step) }
                : box
            )
          );
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (selectedBoxes.size > 1) {
          setQuestionBoxes(
            questionBoxes.map((box) =>
              selectedBoxes.has(box.id)
                ? { ...box, x: Math.min(rect.width - box.width, box.x + step) }
                : box
            )
          );
        } else if (selectedBox) {
          setQuestionBoxes(
            questionBoxes.map((box) =>
              box.id === selectedBox
                ? { ...box, x: Math.min(rect.width - box.width, box.x + step) }
                : box
            )
          );
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (selectedBoxes.size > 1) {
          setQuestionBoxes(
            questionBoxes.map((box) =>
              selectedBoxes.has(box.id)
                ? { ...box, y: Math.max(0, box.y - step) }
                : box
            )
          );
        } else if (selectedBox) {
          setQuestionBoxes(
            questionBoxes.map((box) =>
              box.id === selectedBox
                ? { ...box, y: Math.max(0, box.y - step) }
                : box
            )
          );
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (selectedBoxes.size > 1) {
          setQuestionBoxes(
            questionBoxes.map((box) =>
              selectedBoxes.has(box.id)
                ? { ...box, y: Math.min(rect.height - box.height, box.y + step) }
                : box
            )
          );
        } else if (selectedBox) {
          setQuestionBoxes(
            questionBoxes.map((box) =>
              box.id === selectedBox
                ? { ...box, y: Math.min(rect.height - box.height, box.y + step) }
                : box
            )
          );
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBox, selectedBoxes, questionBoxes, editingBoxId, copiedBoxes]);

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

  // 自動枠検出（ベータ版）
  const handleAutoDetectLayout = async () => {
    const container = containerRef.current;
    if (!container) {
      alert('自動検出に失敗しました（コンテナが見つかりません）');
      return;
    }

    if (!(image && image.file)) {
      alert('画像ファイルが見つかりませんでした');
      return;
    }

    setIsAutoDetecting(true);

    try {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        throw new Error('表示領域のサイズが取得できませんでした');
      }

      // 画像の実際の表示サイズを取得（object-contain の場合、画像のアスペクト比を考慮）
      const imgElement = container.querySelector('img');
      if (!imgElement) {
        throw new Error('画像要素が見つかりませんでした');
      }

      // 画像の自然サイズと表示サイズを取得
      const naturalWidth = imgElement.naturalWidth;
      const naturalHeight = imgElement.naturalHeight;
      const displayRect = imgElement.getBoundingClientRect();

      // object-contain の場合、実際の画像の表示サイズを計算
      const containerAspect = rect.width / rect.height;
      const imageAspect = naturalWidth / naturalHeight;

      let imageDisplayWidth: number;
      let imageDisplayHeight: number;
      let imageOffsetX: number;
      let imageOffsetY: number;

      if (imageAspect > containerAspect) {
        // 画像が横長：幅に合わせる
        imageDisplayWidth = rect.width;
        imageDisplayHeight = rect.width / imageAspect;
        imageOffsetX = 0;
        imageOffsetY = (rect.height - imageDisplayHeight) / 2;
      } else {
        // 画像が縦長：高さに合わせる
        imageDisplayWidth = rect.height * imageAspect;
        imageDisplayHeight = rect.height;
        imageOffsetX = (rect.width - imageDisplayWidth) / 2;
        imageOffsetY = 0;
      }

      const formData = new FormData();
      formData.append('image', image.file);

      // テンプレート情報があればヒントとして送る
      if (template) {
        formData.append(
          'templateMeta',
          JSON.stringify({
            answers: template.answers.map((a) => ({
              majorNumber: a.majorNumber,
              questionNumber: a.questionNumber,
            })),
          }),
        );
      }

      const res = await fetch('/api/layout/auto-detect', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          data.error || '自動検出に失敗しました（サーバーエラー）',
        );
      }

      const data = await res.json();
      const normalizedBoxes = (data.normalizedBoxes || []) as Array<{
        id: string;
        majorNumber?: number;
        questionNumber: number;
        xNorm: number;
        yNorm: number;
        widthNorm: number;
        heightNorm: number;
      }>;

      if (!normalizedBoxes.length) {
        alert(
          '自動検出で有効な枠が見つかりませんでした。\n必要に応じて手動で枠を追加・編集してください。',
        );
        return;
      }

      // デバッグ用：縦長の枠がないかチェック
      const verticalBoxes = normalizedBoxes.filter(
        (box) => box.heightNorm > box.widthNorm,
      );
      if (verticalBoxes.length > 0) {
        console.warn(
          `縦長の枠が ${verticalBoxes.length} 個検出されました:`,
          verticalBoxes.slice(0, 5).map((b) => ({
            id: b.id,
            widthNorm: b.widthNorm,
            heightNorm: b.heightNorm,
            aspect: b.widthNorm / b.heightNorm,
          })),
        );
      }

      let boxes: QuestionBox[] = normalizedBoxes
        .filter((box) => {
          // 縦長の枠は除外
          if (box.heightNorm > box.widthNorm) {
            return false;
          }
          // 正規化座標が0-1の範囲内かチェック
          if (
            box.xNorm < 0 ||
            box.yNorm < 0 ||
            box.xNorm + box.widthNorm > 1.0 ||
            box.yNorm + box.heightNorm > 1.0
          ) {
            console.warn('画像の範囲外の枠を除外:', box);
            return false;
          }
          return true;
        })
        .map((box) => ({
          id: box.id,
          majorNumber: box.majorNumber,
          questionNumber: box.questionNumber,
          // 実際の画像の表示サイズを使って座標変換
          x: box.xNorm * imageDisplayWidth + imageOffsetX,
          y: box.yNorm * imageDisplayHeight + imageOffsetY,
          width: box.widthNorm * imageDisplayWidth,
          height: box.heightNorm * imageDisplayHeight,
        }));

      // 左上から横列順にソートして、自動で問番号を割り当て
      boxes = boxes.sort((a, b) => {
        // まずY座標で比較（上から下へ）
        const yDiff = a.y - b.y;
        if (Math.abs(yDiff) > 20) {
          // Y座標の差が20px以上なら別の行とみなす
          return yDiff;
        }
        // 同じ行ならX座標で比較（左から右へ）
        return a.x - b.x;
      });

      // 問番号を1から順に割り当て
      boxes = boxes.map((box, index) => ({
        ...box,
        questionNumber: index + 1,
        majorNumber: undefined, // 自動割り当て時は大問番号をクリア
      }));

      setQuestionBoxes(boxes);
      setSelectedBox(null);
      setSelectedBoxes(new Set());
    } catch (e) {
      console.error('Auto layout detect error:', e);
      alert(
        e instanceof Error
          ? e.message
          : '自動検出に失敗しました。手動で枠を調整してください。',
      );
    } finally {
      setIsAutoDetecting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">問題枠設定（百問繚乱形式）</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAddBox}
            className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600"
          >
            枠を追加
          </button>
          <button
            type="button"
            onClick={handlePreviewCrop}
            className="px-3 py-1 bg-sky-500 text-white rounded text-sm hover:bg-sky-600"
          >
            切り出しプレビュー
          </button>
          <button
            type="button"
            onClick={handleSaveLayout}
            className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
          >
            レイアウトを保存
          </button>
          <button
            type="button"
            onClick={handleAutoDetectLayout}
            disabled={isAutoDetecting}
            className={`px-3 py-1 rounded text-sm text-white transition-colors ${
              isAutoDetecting
                ? 'bg-purple-300 cursor-wait'
                : 'bg-purple-500 hover:bg-purple-600'
            }`}
          >
            {isAutoDetecting ? '自動検出中…' : '自動検出（ベータ）'}
          </button>
          <button
            type="button"
            onClick={renumberBoxes}
            disabled={questionBoxes.length === 0}
            className="px-3 py-1 bg-orange-500 text-white rounded text-sm hover:bg-orange-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            問番号を再割り当て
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
          onMouseDown={(e) => {
            // 枠やリサイズハンドル以外をクリックした場合
            const target = e.target as HTMLElement;
            if (
              target.closest('[data-box-id]') ||
              target.closest('[data-resize-handle]') ||
              editingBoxId ||
              isCreatingBox
            ) {
              return;
            }
            
            const container = containerRef.current;
            if (!container) return;
            
            const rect = container.getBoundingClientRect();
            const containerX = e.clientX - rect.left;
            const containerY = e.clientY - rect.top;
            
            // ダブルクリック検知（300ms以内で同じ位置付近の2回目のクリック）
            const now = Date.now();
            const timeSinceLastClick = now - lastClickTimeRef.current;
            const lastPos = lastClickPositionRef.current;
            const isDoubleClick = 
              timeSinceLastClick < 300 &&
              lastPos &&
              Math.abs(containerX - lastPos.x) < 10 &&
              Math.abs(containerY - lastPos.y) < 10;
            
            if (isDoubleClick) {
              // ダブルクリック検知：枠作成を開始（矩形選択は開始しない）
              const handled = handleDoubleClickStart(containerX, containerY);
              if (handled) {
                // ダブルクリックを処理したので、矩形選択は開始しない
                lastClickTimeRef.current = 0; // リセット
                lastClickPositionRef.current = null;
                return;
              }
            }
            
            // シングルクリック：クリック情報を記録
            lastClickTimeRef.current = now;
            lastClickPositionRef.current = { x: containerX, y: containerY };
            
            // 矩形選択を開始
            setIsSelecting(true);
            setSelectionStart({ x: containerX, y: containerY });
            setSelectionEnd({ x: containerX, y: containerY });
            
            // Shift/Ctrl/Cmdキーが押されていない場合は選択をクリア
            if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
              setSelectedBoxes(new Set());
              setSelectedBox(null);
            }
          }}
        >
          <Image
            src={image.url}
            alt="レイアウト編集"
            fill
            className="object-contain pointer-events-none select-none"
            unoptimized
            draggable={false}
          />

          {/* 矩形選択のUI */}
          {isSelecting && selectionStart && selectionEnd && (
            <div
              className="absolute border-2 border-blue-400 bg-blue-200/20 pointer-events-none z-30"
              style={{
                left: `${Math.min(selectionStart.x, selectionEnd.x)}px`,
                top: `${Math.min(selectionStart.y, selectionEnd.y)}px`,
                width: `${Math.abs(selectionEnd.x - selectionStart.x)}px`,
                height: `${Math.abs(selectionEnd.y - selectionStart.y)}px`,
              }}
            />
          )}


          {questionBoxes.map((box) => {
            const questionLabel = box.majorNumber !== undefined
              ? `大問${box.majorNumber} (${box.questionNumber})`
              : `問${box.questionNumber}`;

            return (
              <div
                key={box.id}
                data-box-id={box.id}
                className={`absolute border-2 ${
                  isCreatingBox && box.id === selectedBox
                    ? 'border-green-500 bg-green-100/30 dark:bg-green-900/20'
                    : selectedBoxes.has(box.id)
                    ? 'border-blue-500 bg-blue-100/20 dark:bg-blue-900/10'
                    : 'border-gray-400 bg-gray-100/10 dark:bg-gray-800/10'
                } cursor-move`}
                style={{
                  left: `${box.x}px`,
                  top: `${box.y}px`,
                  width: `${box.width}px`,
                  height: `${box.height}px`,
                }}
                onMouseDown={(e) => handleMouseDown(e, box.id)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  handleDoubleClick(box.id);
                }}
              >
                {/* 問番号ラベル（枠の内側、左上角に小さく透過表示） */}
                <div 
                  className="absolute top-0 left-0 pointer-events-none z-20"
                >
                  {editingBoxId === box.id ? (
                    <input
                      ref={inputRef}
                      type="number"
                      min="1"
                      value={editingValue}
                      onChange={(e) => {
                        setEditingValue(e.target.value);
                        // 入力中はエラーをクリア
                        if (editingError) {
                          setEditingError('');
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.stopPropagation();
                          handleQuestionNumberConfirm(box.id);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          e.stopPropagation();
                          handleQuestionNumberCancel();
                        }
                      }}
                      onBlur={(e) => {
                        // エラーがない場合のみ確定
                        if (!editingError) {
                          handleQuestionNumberConfirm(box.id, true);
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className={`px-1 py-0.5 text-[7px] font-light border rounded bg-white/90 dark:bg-gray-800/90 text-gray-800 dark:text-gray-200 shadow-sm text-center min-w-[24px] ${
                        editingError ? 'border-red-400 ring-1 ring-red-400' : 'border-gray-300/50 dark:border-gray-600/50'
                      }`}
                      style={{ pointerEvents: 'auto', fontFamily: 'system-ui, -apple-system, sans-serif' }}
                    />
                  ) : (
                    <div 
                      className={`
                        px-1.5 py-0.5 text-[7px] font-medium rounded whitespace-nowrap
                        ${selectedBoxes.has(box.id) 
                          ? 'bg-blue-600/85 text-white shadow-sm' 
                          : 'bg-black/70 dark:bg-gray-900/80 text-white shadow-sm'
                        }
                        backdrop-blur-[3px]
                      `}
                      style={{ 
                        fontFamily: 'system-ui, -apple-system, sans-serif', 
                        letterSpacing: '0.03em',
                        textShadow: '0 0 2px rgba(0,0,0,0.3), 0 1px 1px rgba(0,0,0,0.2)',
                        transformOrigin: 'top left',
                        transform: (() => {
                          // 枠のサイズに応じて縮小率を計算
                          const minWidth = 20; // 最小幅（px）
                          const minHeight = 8; // 最小高さ（px）
                          const scaleX = box.width < minWidth ? Math.max(0.5, box.width / minWidth) : 1;
                          const scaleY = box.height < minHeight ? Math.max(0.5, box.height / minHeight) : 1;
                          const scale = Math.min(scaleX, scaleY);
                          return scale < 1 ? `scale(${scale})` : 'scale(1)';
                        })(),
                        maxWidth: '100%',
                        overflow: 'hidden'
                      }}
                    >
                      {questionLabel}
                      {selectedBoxes.size > 1 && selectedBoxes.has(box.id) && (
                        <span className="ml-0.5 text-[6px] opacity-80">({selectedBoxes.size})</span>
                      )}
                    </div>
                  )}
                  {/* エラーメッセージ */}
                  {editingBoxId === box.id && editingError && (
                    <div className="absolute top-full left-0 mt-0.5 px-1 py-0.5 text-[7px] text-red-600 bg-red-50/90 dark:bg-red-900/30 dark:text-red-400 rounded border border-red-300 dark:border-red-700 whitespace-nowrap z-10">
                      {editingError}
                    </div>
                  )}
                </div>
                {/* リサイズハンドル（4隅と4辺）- 見た目は小さく、操作領域は広く */}
                {selectedBoxes.has(box.id) && selectedBoxes.size === 1 && !editingBoxId && (
                  <>
                    {/* 4隅 - 見た目は小さく（1.5x1.5px）、でも操作領域は広く（8x8px）、前面に表示 */}
                    <div
                      className="absolute cursor-nw-resize z-30"
                      style={{
                        top: '-4px',
                        left: '-4px',
                        width: '8px',
                        height: '8px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        // TODO: 左上リサイズ
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-blue-500 border border-white rounded-full shadow-sm hover:bg-blue-600" />
                    </div>
                    <div
                      className="absolute cursor-ne-resize z-30"
                      style={{
                        top: '-4px',
                        right: '-4px',
                        width: '8px',
                        height: '8px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        // TODO: 右上リサイズ
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-blue-500 border border-white rounded-full shadow-sm hover:bg-blue-600" />
                    </div>
                    <div
                      className="absolute cursor-sw-resize z-30"
                      style={{
                        bottom: '-4px',
                        left: '-4px',
                        width: '8px',
                        height: '8px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        // TODO: 左下リサイズ
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-blue-500 border border-white rounded-full shadow-sm hover:bg-blue-600" />
                    </div>
                    <div
                      data-resize-handle="se"
                      className="absolute cursor-se-resize z-30"
                      style={{
                        bottom: '-4px',
                        right: '-4px',
                        width: '8px',
                        height: '8px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleMouseDown(e, box.id, true);
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-blue-500 border border-white rounded-full shadow-sm hover:bg-blue-600" />
                    </div>
                    {/* 4辺 - 見た目は薄く（4x0.5px）、でも操作領域は広く、4隅より後ろに */}
                    <div
                      className="absolute cursor-n-resize z-20"
                      style={{
                        top: '-4px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '12px',
                        height: '8px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        // TODO: 上辺リサイズ
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-[2px] bg-blue-500/80 border border-white/50 rounded shadow-sm hover:bg-blue-600/80" />
                    </div>
                    <div
                      className="absolute cursor-s-resize z-20"
                      style={{
                        bottom: '-4px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '12px',
                        height: '8px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        // TODO: 下辺リサイズ
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-[2px] bg-blue-500/80 border border-white/50 rounded shadow-sm hover:bg-blue-600/80" />
                    </div>
                    <div
                      className="absolute cursor-w-resize z-20"
                      style={{
                        left: '-4px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '8px',
                        height: '12px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        // TODO: 左辺リサイズ
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[2px] h-4 bg-blue-500/80 border border-white/50 rounded shadow-sm hover:bg-blue-600/80" />
                    </div>
                    <div
                      className="absolute cursor-e-resize z-20"
                      style={{
                        right: '-4px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '8px',
                        height: '12px',
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        // TODO: 右辺リサイズ
                      }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[2px] h-4 bg-blue-500/80 border border-white/50 rounded shadow-sm hover:bg-blue-600/80" />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-sm text-gray-600 dark:text-gray-400">
        <p><strong>使い方:</strong></p>
        <ul className="list-disc list-inside mt-1 space-y-1">
          <li>枠の無いところをダブルクリックしてドラッグで新しい枠を作成（サイズを指定）</li>
          <li>枠の無いところをドラッグで矩形選択（複数選択可能）</li>
          <li>Shift/Ctrl/Cmd + クリックで複数選択</li>
          <li>枠をドラッグして移動（複数選択時は一括移動）</li>
          <li>選択した枠のハンドル（青い点・線）をドラッグしてサイズ変更</li>
          <li>枠をクリックして選択、ダブルクリックで問番号を編集</li>
          <li>問番号編集時：Enterで確定、Escでキャンセル</li>
          <li>問番号は重複できません（既存の番号を入力すると警告が表示されます）</li>
          <li>Ctrl+Cで選択中の枠をコピー、Ctrl+Vで貼り付け（複製）</li>
          <li>矢印キー（↑↓←→）で選択中の枠を移動（Shiftキーで10px移動、複数選択時は一括移動）</li>
          <li>Deleteキーで選択中の枠を削除（複数選択時は一括削除）</li>
          <li>「問番号を再割り当て」で左上から横列順に自動で番号を振り直し（重複を避けます）</li>
          <li>「枠を追加」ボタンでも新しい問題枠を追加できます</li>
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


