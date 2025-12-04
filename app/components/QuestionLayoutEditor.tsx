'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useAnswerTemplateStore } from '@/app/store/answerTemplateStore';
import { useScoringStore, ScoringImage, QuestionBox as ScoringQuestionBox } from '@/app/store/scoringStore';
import { useLayoutTemplateStore, NormalizedBox } from '@/app/store/layoutTemplateStore';
import { useSession } from 'next-auth/react';
import { useUserData } from '@/app/hooks/useUserData';
import { useSettingsStore } from '@/app/store/settingsStore';
import { useRouter } from 'next/navigation';
import { AutoDetectSettings, AutoDetectParams } from '@/app/components/AutoDetectSettings';
import { PixelRuler } from '@/app/components/PixelRuler';

interface QuestionLayoutEditorProps {
  image: ScoringImage;
  readOnly?: boolean;
  isPositionAdjustMode?: boolean; // 位置調整モード（枠は固定、画像のみ移動可能）
  templateImage?: ScoringImage; // 見本画像（位置調整モードで枠を表示するため）
}

type QuestionBox = ScoringQuestionBox;

export function QuestionLayoutEditor({ 
  image, 
  readOnly = false, 
  isPositionAdjustMode = false,
  templateImage 
}: QuestionLayoutEditorProps) {
  const { getCurrentTemplate } = useAnswerTemplateStore();
  const { updateImage, images } = useScoringStore();
  const currentImage = images.find((img) => img.id === image.id) || image;
  
  // 位置調整モードでは見本画像の枠を使用、そうでなければ現在の画像の枠を使用
  const questionBoxes = isPositionAdjustMode && templateImage
    ? (templateImage.questionBoxes || [])
    : (currentImage.questionBoxes || []);
  
  const [selectedBox, setSelectedBox] = useState<string | null>(null);
  const [selectedBoxes, setSelectedBoxes] = useState<Set<string>>(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 }); // 画像座標系でのドラッグ開始位置
  const [isResizing, setIsResizing] = useState(false);
  const [isAutoDetecting, setIsAutoDetecting] = useState(false);
  const [isSimilarDetecting, setIsSimilarDetecting] = useState(false);
  const [showAutoDetectSettings, setShowAutoDetectSettings] = useState(false);
  const [autoDetectParams, setAutoDetectParams] = useState<AutoDetectParams | null>(null);
  const [similarityThreshold] = useState(0.7);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{ x: number; y: number } | null>(null); // 画像座標系
  const [selectionEnd, setSelectionEnd] = useState<{ x: number; y: number } | null>(null); // 画像座標系
  const [isCreatingBox, setIsCreatingBox] = useState(false);
  const [creatingBoxStart, setCreatingBoxStart] = useState<{ x: number; y: number } | null>(null); // 画像座標系
  const [editingBoxId, setEditingBoxId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string>('');
  const [editingError, setEditingError] = useState<string>('');
  const [copiedBoxes, setCopiedBoxes] = useState<QuestionBox[]>([]);
  const [pasteOffset, setPasteOffset] = useState({ x: 0, y: 0 });
  const [isAdjustingPosition, setIsAdjustingPosition] = useState(isPositionAdjustMode); // 位置補正モード（プロップから初期化）
  const [imageDragStart, setImageDragStart] = useState<{ x: number; y: number } | null>(null); // 画像ドラッグ開始位置（コンテナ座標系）
  const [snapGuide, setSnapGuide] = useState<{ x?: number; y?: number; type: 'vertical' | 'horizontal' | null } | null>(null); // スナップガイドライン
  
  // Undo/Redo用の履歴管理
  const [history, setHistory] = useState<QuestionBox[][]>([questionBoxes]); // 操作履歴
  const [historyIndex, setHistoryIndex] = useState<number>(0); // 現在の履歴インデックス
  const isUndoRedoRef = useRef<boolean>(false); // Undo/Redo実行中かどうか（履歴に追加しないため）
  const lastHistoryUpdateRef = useRef<number>(0); // 最後の履歴更新時刻（連続操作をまとめるため）
  
  // 位置調整モードが変更されたら内部状態を更新
  useEffect(() => {
    setIsAdjustingPosition(isPositionAdjustMode);
  }, [isPositionAdjustMode]);
  
  // questionBoxesが変更されたら履歴を更新（Undo/Redo実行時は除く）
  useEffect(() => {
    if (!isUndoRedoRef.current && !isPositionAdjustMode) {
      const now = Date.now();
      setHistory((prevHistory) => {
        setHistoryIndex((prevIndex) => {
          // 連続操作（500ms以内）はまとめる
          if (now - lastHistoryUpdateRef.current < 500) {
            // 最後の履歴を更新
            const newHistory = [...prevHistory];
            newHistory[prevIndex] = [...questionBoxes];
            return prevIndex;
          } else {
            // 新しい履歴を追加
            const newHistory = prevHistory.slice(0, prevIndex + 1);
            newHistory.push([...questionBoxes]);
            lastHistoryUpdateRef.current = now;
            return newHistory.length - 1;
          }
        });
        // 連続操作の場合は履歴を更新、そうでなければ新しい履歴を返す
        if (now - lastHistoryUpdateRef.current < 500) {
          const newHistory = [...prevHistory];
          newHistory[historyIndex] = [...questionBoxes];
          return newHistory;
        } else {
          const newHistory = prevHistory.slice(0, historyIndex + 1);
          newHistory.push([...questionBoxes]);
          return newHistory;
        }
      });
    }
    isUndoRedoRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionBoxes]);
  const lastClickTimeRef = useRef<number>(0);
  const lastClickPositionRef = useRef<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewSectionRef = useRef<HTMLDivElement>(null);
  
  const { data: session } = useSession();
  const template = getCurrentTemplate();
  const { saveTemplate, getTemplate, templates, currentTemplateId, setCurrentTemplate } = useLayoutTemplateStore();
  const userId = (session?.user as any)?.id || null;
  const { filterByUser } = useUserData();
  const { shortcuts } = useSettingsStore();
  const router = useRouter();
  
  // 画像の表示情報を取得（コンテナ内での画像の実際の位置とサイズ）
  const getImageDisplayInfo = () => {
    const container = containerRef.current;
    if (!container) return null;

    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const imgElement = container.querySelector('img');
    if (!imgElement) return null;

    const naturalWidth = imgElement.naturalWidth || imgElement.width;
    const naturalHeight = imgElement.naturalHeight || imgElement.height;
    
    if (!naturalWidth || !naturalHeight) return null;

    // object-contain の場合の計算
    const containerAspect = rect.width / rect.height;
    const imageAspect = naturalWidth / naturalHeight;
    
    let imageDisplayWidth: number;
    let imageDisplayHeight: number;
    let imageOffsetX: number;
    let imageOffsetY: number;

    if (imageAspect > containerAspect) {
      imageDisplayWidth = rect.width;
      imageDisplayHeight = rect.width / imageAspect;
      imageOffsetX = 0;
      imageOffsetY = (rect.height - imageDisplayHeight) / 2;
    } else {
      imageDisplayWidth = rect.height * imageAspect;
      imageDisplayHeight = rect.height;
      imageOffsetX = (rect.width - imageDisplayWidth) / 2;
      imageOffsetY = 0;
    }

    return {
      imageDisplayWidth,
      imageDisplayHeight,
      imageOffsetX,
      imageOffsetY,
      containerWidth: rect.width,
      containerHeight: rect.height,
      naturalWidth,
      naturalHeight,
    };
  };

  // コンテナ座標（マウスイベントの座標）を画像座標に変換
  const containerToImageCoords = (containerX: number, containerY: number) => {
    const info = getImageDisplayInfo();
    if (!info) return { x: 0, y: 0 };
    const imageX = containerX - info.imageOffsetX;
    const imageY = containerY - info.imageOffsetY;
    return {
      x: Math.max(0, Math.min(imageX, info.imageDisplayWidth)),
      y: Math.max(0, Math.min(imageY, info.imageDisplayHeight)),
    };
  };

  // 画像座標をコンテナ座標に変換
  const imageToContainerCoords = (imageX: number, imageY: number) => {
    const info = getImageDisplayInfo();
    if (!info) return { x: imageX, y: imageY };
    return {
      x: imageX + info.imageOffsetX,
      y: imageY + info.imageOffsetY,
    };
  };

  // 正規化座標から表示用のコンテナ座標に変換（位置補正オフセットを考慮）
  const getDisplayBoxes = (): Array<QuestionBox & { 
    x: number; 
    y: number; 
    width: number; 
    height: number;
    imageX: number;
    imageY: number;
  }> => {
    const info = getImageDisplayInfo();
    if (!info || questionBoxes.length === 0) return [];
    
    // 位置補正オフセット
    const offset = currentImage.layoutOffset || { x: 0, y: 0 };
    
    // 位置調整モードではピクセル単位、通常モードでは正規化座標から計算
    let offsetX: number;
    let offsetY: number;
    if (isPositionAdjustMode) {
      // ピクセル単位で保存されている場合
      offsetX = offset.x || 0;
      offsetY = offset.y || 0;
    } else {
      // 正規化座標から計算
      offsetX = (offset.x || 0) * info.imageDisplayWidth;
      offsetY = (offset.y || 0) * info.imageDisplayHeight;
    }
    
    return questionBoxes.map((box) => {
      // 位置調整モードでは、枠の位置は見本のまま（オフセットを適用しない）
      // 通常モードでは、オフセットを適用
      const imageX = box.xNorm * info.imageDisplayWidth + (isAdjustingPosition || isPositionAdjustMode ? 0 : offsetX);
      const imageY = box.yNorm * info.imageDisplayHeight + (isAdjustingPosition || isPositionAdjustMode ? 0 : offsetY);
      const width = box.widthNorm * info.imageDisplayWidth;
      const height = box.heightNorm * info.imageDisplayHeight;
      
      return {
        ...box,
        x: imageX + info.imageOffsetX,
        y: imageY + info.imageOffsetY,
        width,
        height,
        imageX: box.xNorm * info.imageDisplayWidth, // 見本の位置（オフセットなし）
        imageY: box.yNorm * info.imageDisplayHeight,
      };
    });
  };
  
  const displayBoxes = getDisplayBoxes();

  // 正規化座標でquestionBoxesを更新
  const updateQuestionBoxes = (updater: (boxes: QuestionBox[]) => QuestionBox[]) => {
    const newBoxes = updater(questionBoxes);
    updateImage(image.id, { questionBoxes: newBoxes });
  };
  
  // Undo: 前の状態に戻す
  const handleUndo = () => {
    if (historyIndex > 0 && !isPositionAdjustMode) {
      isUndoRedoRef.current = true;
      const prevIndex = historyIndex - 1;
      const prevBoxes = history[prevIndex];
      setHistoryIndex(prevIndex);
      updateImage(image.id, { questionBoxes: [...prevBoxes] });
    }
  };
  
  // Redo: 次の状態に進む
  const handleRedo = () => {
    if (historyIndex < history.length - 1 && !isPositionAdjustMode) {
      isUndoRedoRef.current = true;
      const nextIndex = historyIndex + 1;
      const nextBoxes = history[nextIndex];
      setHistoryIndex(nextIndex);
      updateImage(image.id, { questionBoxes: [...nextBoxes] });
    }
  };

  // 画像座標から正規化座標に変換
  const imageToNormalized = (imageX: number, imageY: number, width: number, height: number) => {
    const info = getImageDisplayInfo();
    if (!info) return { xNorm: 0, yNorm: 0, widthNorm: 0, heightNorm: 0 };
    
    return {
      xNorm: Math.max(0, Math.min(1, imageX / info.imageDisplayWidth)),
      yNorm: Math.max(0, Math.min(1, imageY / info.imageDisplayHeight)),
      widthNorm: Math.max(0.01, Math.min(1, width / info.imageDisplayWidth)),
      heightNorm: Math.max(0.01, Math.min(1, height / info.imageDisplayHeight)),
    };
  };

  // スナップポイントを計算（他の枠の端や中心にスナップ）
  const calculateSnapPoint = (
    targetX: number,
    targetY: number,
    targetWidth: number,
    targetHeight: number,
    excludeBoxId?: string
  ): { x: number; y: number; guide: { x?: number; y?: number; type: 'vertical' | 'horizontal' | null } | null } => {
    const info = getImageDisplayInfo();
    if (!info) return { x: targetX, y: targetY, guide: null };

    const snapThreshold = 10; // スナップ距離の閾値（ピクセル）
    let snappedX = targetX;
    let snappedY = targetY;
    let guide: { x?: number; y?: number; type: 'vertical' | 'horizontal' | null } | null = null;

    // 他の枠のスナップポイントを収集
    const snapPoints: Array<{ x: number; y: number; type: 'vertical' | 'horizontal' }> = [];
    
    for (const box of displayBoxes) {
      if (excludeBoxId && box.id === excludeBoxId) continue;
      
      // 枠の4つの角と中心
      snapPoints.push(
        { x: box.imageX, y: box.imageY, type: 'vertical' }, // 左上
        { x: box.imageX + box.width, y: box.imageY, type: 'vertical' }, // 右上
        { x: box.imageX, y: box.imageY + box.height, type: 'vertical' }, // 左下
        { x: box.imageX + box.width, y: box.imageY + box.height, type: 'vertical' }, // 右下
        { x: box.imageX + box.width / 2, y: box.imageY + box.height / 2, type: 'vertical' }, // 中心
        // 端のスナップポイント
        { x: box.imageX, y: box.imageY + box.height / 2, type: 'vertical' }, // 左端中央
        { x: box.imageX + box.width, y: box.imageY + box.height / 2, type: 'vertical' }, // 右端中央
        { x: box.imageX + box.width / 2, y: box.imageY, type: 'horizontal' }, // 上端中央
        { x: box.imageX + box.width / 2, y: box.imageY + box.height, type: 'horizontal' }, // 下端中央
      );
    }

    // ターゲットの4つの角と中心
    const targetPoints = [
      { x: targetX, y: targetY }, // 左上
      { x: targetX + targetWidth, y: targetY }, // 右上
      { x: targetX, y: targetY + targetHeight }, // 左下
      { x: targetX + targetWidth, y: targetY + targetHeight }, // 右下
      { x: targetX + targetWidth / 2, y: targetY + targetHeight / 2 }, // 中心
    ];

    // 最も近いスナップポイントを探す
    let minDistance = Infinity;
    let bestSnap: { x: number; y: number; type: 'vertical' | 'horizontal' } | null = null;
    let bestTargetPoint: { x: number; y: number } | null = null;

    for (const targetPoint of targetPoints) {
      for (const snapPoint of snapPoints) {
        const distance = Math.sqrt(
          Math.pow(targetPoint.x - snapPoint.x, 2) + Math.pow(targetPoint.y - snapPoint.y, 2)
        );
        
        if (distance < snapThreshold && distance < minDistance) {
          minDistance = distance;
          bestSnap = snapPoint;
          bestTargetPoint = targetPoint;
        }
      }
    }

    if (bestSnap && bestTargetPoint) {
      // スナップ位置を計算
      const deltaX = bestSnap.x - bestTargetPoint.x;
      const deltaY = bestSnap.y - bestTargetPoint.y;
      snappedX = targetX + deltaX;
      snappedY = targetY + deltaY;

      // ガイドラインを設定
      if (bestSnap.type === 'vertical') {
        guide = { x: bestSnap.x, type: 'vertical' };
      } else {
        guide = { y: bestSnap.y, type: 'horizontal' };
      }
    }

    return { x: snappedX, y: snappedY, guide };
  };

  // ショートカットキーのマッチング
  const matchesShortcut = (e: KeyboardEvent | React.KeyboardEvent, shortcut: string) => {
    const parts = shortcut.toLowerCase().split('+');
    const key = parts[parts.length - 1].trim();
    const hasCtrl = parts.includes('ctrl') || parts.includes('cmd') || parts.includes('meta');
    const hasShift = parts.includes('shift');
    const hasAlt = parts.includes('alt');

    return (
      e.key.toLowerCase() === key &&
      (e.ctrlKey || e.metaKey) === hasCtrl &&
      e.shiftKey === hasShift &&
      e.altKey === hasAlt
    );
  };

  // テンプレートから初期ボックスを生成
  useEffect(() => {
    if (template && questionBoxes.length === 0 && !image.notes) {
      const info = getImageDisplayInfo();
      if (!info) return;
      
      const boxes: QuestionBox[] = template.answers.map((answer, index) => {
        const defaultX = 50 + (index % 3) * 200;
        const defaultY = 50 + Math.floor(index / 3) * 100;
        const defaultWidth = 150;
        const defaultHeight = 80;
        
        const normalized = imageToNormalized(defaultX, defaultY, defaultWidth, defaultHeight);
        return {
          id: `box-${index}`,
          majorNumber: answer.majorNumber,
          questionNumber: answer.questionNumber,
          ...normalized,
        };
      });
      updateImage(image.id, { questionBoxes: boxes });
    }
  }, [template, image.notes, questionBoxes.length]);

  // 枠のマウスダウン処理
  const handleBoxMouseDown = (e: React.MouseEvent, boxId: string, isResize: boolean = false) => {
    e.stopPropagation();
    if (editingBoxId || readOnly) return;
    
    const box = displayBoxes.find((b) => b.id === boxId);
    if (!box) return;

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const containerX = e.clientX - rect.left;
    const containerY = e.clientY - rect.top;
    const imageCoords = containerToImageCoords(containerX, containerY);

    // Shift/Ctrl/Cmdキーで複数選択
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
    
    setSelectedBox(boxId);
    setSelectedBoxes(new Set([boxId]));
    setIsDragging(!isResize);
    setIsResizing(isResize);
    
    // ドラッグ開始位置を画像座標系で記録
    if (isResize) {
      // リサイズ時：右下角からの相対位置
      setDragStart({
        x: imageCoords.x - (box.imageX + box.width),
        y: imageCoords.y - (box.imageY + box.height),
      });
    } else {
      // ドラッグ時：左上角からの相対位置
      setDragStart({
        x: imageCoords.x - box.imageX,
        y: imageCoords.y - box.imageY,
      });
    }
  };

  // マウス移動処理
  const handleMouseMove = (e: React.MouseEvent) => {
    // 位置調整モードでは readOnly でもマウス移動を処理
    if (readOnly && !isPositionAdjustMode) return;
    
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const containerX = e.clientX - rect.left;
    const containerY = e.clientY - rect.top;
    
    // 位置補正モード：画像をドラッグ
    if ((isAdjustingPosition || isPositionAdjustMode) && isDragging && imageDragStart) {
      const info = getImageDisplayInfo();
      if (!info) return;
      
      const deltaX = containerX - imageDragStart.x;
      const deltaY = containerY - imageDragStart.y;
      
      // コンテナ座標の変化を画像座標の変化に変換
      const imageDeltaX = deltaX;
      const imageDeltaY = deltaY;
      
      const currentOffset = currentImage.layoutOffset || { x: 0, y: 0 };
      
      // 位置調整モードではピクセル単位、通常モードでは正規化座標
      if (isPositionAdjustMode) {
        // ピクセル単位で保存
        updateImage(image.id, {
          layoutOffset: {
            x: (currentOffset.x || 0) + imageDeltaX,
            y: (currentOffset.y || 0) + imageDeltaY,
          },
        });
      } else {
        // 正規化座標で保存
        const newOffsetX = (currentOffset.x || 0) + imageDeltaX / info.imageDisplayWidth;
        const newOffsetY = (currentOffset.y || 0) + imageDeltaY / info.imageDisplayHeight;
        updateImage(image.id, {
          layoutOffset: {
            x: Math.max(-1, Math.min(1, newOffsetX)),
            y: Math.max(-1, Math.min(1, newOffsetY)),
          },
        });
      }
      
      setImageDragStart({ x: containerX, y: containerY });
      return;
    }
    
    const imageCoords = containerToImageCoords(containerX, containerY);
    const imageX = imageCoords.x;
    const imageY = imageCoords.y;

    // 枠作成中
    if (isCreatingBox && selectedBox && creatingBoxStart) {
      const info = getImageDisplayInfo();
      if (!info) return;
      
      let newWidth = Math.max(20, imageX - creatingBoxStart.x);
      let newHeight = Math.max(20, imageY - creatingBoxStart.y);
      const maxWidth = info.imageDisplayWidth - creatingBoxStart.x;
      const maxHeight = info.imageDisplayHeight - creatingBoxStart.y;
      let clampedWidth = Math.min(newWidth, maxWidth);
      let clampedHeight = Math.min(newHeight, maxHeight);
      
      // スナップポイントを計算（作成中の枠の右下角をスナップ）
      const snapResult = calculateSnapPoint(
        creatingBoxStart.x,
        creatingBoxStart.y,
        clampedWidth,
        clampedHeight,
        selectedBox || undefined
      );
      
      // スナップ結果を反映（右下角がスナップされた場合、幅と高さを調整）
      if (snapResult.guide) {
        if (snapResult.guide.type === 'vertical' && snapResult.guide.x !== undefined) {
          clampedWidth = Math.max(20, snapResult.guide.x - creatingBoxStart.x);
        }
        if (snapResult.guide.type === 'horizontal' && snapResult.guide.y !== undefined) {
          clampedHeight = Math.max(20, snapResult.guide.y - creatingBoxStart.y);
        }
      }
      
      setSnapGuide(snapResult.guide);
      
      const normalized = imageToNormalized(
        creatingBoxStart.x,
        creatingBoxStart.y,
        clampedWidth,
        clampedHeight
      );
      
      updateQuestionBoxes((boxes) =>
        boxes.map((box) =>
          box.id === selectedBox ? { ...box, ...normalized } : box
        )
      );
      return;
    }

    // 矩形選択中
    if (isSelecting && selectionStart) {
      setSelectionEnd({ x: imageX, y: imageY });
      return;
    }

    // 複数選択時の移動
    if (selectedBoxes.size > 1 && isDragging && !isResizing) {
      const baseBox = displayBoxes.find((b) => b.id === selectedBox);
      if (!baseBox) return;
      
      const info = getImageDisplayInfo();
      if (!info) return;
      
      let newBaseX = imageX - dragStart.x;
      let newBaseY = imageY - dragStart.y;
      
      // スナップポイントを計算（ベースボックスの位置を基準に）
      const snapResult = calculateSnapPoint(newBaseX, newBaseY, baseBox.width, baseBox.height, selectedBox || undefined);
      newBaseX = snapResult.x;
      newBaseY = snapResult.y;
      setSnapGuide(snapResult.guide);
      
      const deltaX = newBaseX - baseBox.imageX;
      const deltaY = newBaseY - baseBox.imageY;

      updateQuestionBoxes((boxes) =>
        boxes.map((box) => {
          if (!selectedBoxes.has(box.id)) return box;
          
          const displayBox = displayBoxes.find((b) => b.id === box.id);
          if (!displayBox) return box;
          
          const newImageX = Math.max(0, Math.min(displayBox.imageX + deltaX, info.imageDisplayWidth - displayBox.width));
          const newImageY = Math.max(0, Math.min(displayBox.imageY + deltaY, info.imageDisplayHeight - displayBox.height));
          
          const normalized = imageToNormalized(newImageX, newImageY, displayBox.width, displayBox.height);
          return { ...box, ...normalized };
        })
      );
      return;
    }

    // 単一選択時の移動・リサイズ
    if (!selectedBox || (!isDragging && !isResizing)) return;

    const box = displayBoxes.find((b) => b.id === selectedBox);
    if (!box) return;

    const info = getImageDisplayInfo();
    if (!info) return;
    
    if (isResizing) {
      // リサイズ
      const newWidth = Math.max(20, imageX - box.imageX);
      const newHeight = Math.max(20, imageY - box.imageY);
      const clampedWidth = Math.min(newWidth, info.imageDisplayWidth - box.imageX);
      const clampedHeight = Math.min(newHeight, info.imageDisplayHeight - box.imageY);
      
      const normalized = imageToNormalized(box.imageX, box.imageY, clampedWidth, clampedHeight);
      updateQuestionBoxes((boxes) =>
        boxes.map((b) => (b.id === selectedBox ? { ...b, ...normalized } : b))
      );
    } else {
      // ドラッグ
      let newImageX = Math.max(0, Math.min(imageX - dragStart.x, info.imageDisplayWidth - box.width));
      let newImageY = Math.max(0, Math.min(imageY - dragStart.y, info.imageDisplayHeight - box.height));
      
      // スナップポイントを計算
      const snapResult = calculateSnapPoint(newImageX, newImageY, box.width, box.height, selectedBox || undefined);
      newImageX = snapResult.x;
      newImageY = snapResult.y;
      setSnapGuide(snapResult.guide);
      
      const normalized = imageToNormalized(newImageX, newImageY, box.width, box.height);
      updateQuestionBoxes((boxes) =>
        boxes.map((b) => (b.id === selectedBox ? { ...b, ...normalized } : b))
      );
    }
  };

  // マウスアップ処理
  const handleMouseUp = () => {
    // スナップガイドをクリア
    setSnapGuide(null);
    
    // 位置調整モードでは readOnly でも処理を続行
    if (readOnly && !isPositionAdjustMode) {
      // 位置補正モードの終了（位置調整モードの場合）
      if (isPositionAdjustMode && isDragging) {
        setIsDragging(false);
        setImageDragStart(null);
      }
      return;
    }
    
    // 位置補正モードの終了
    if ((isAdjustingPosition || isPositionAdjustMode) && isDragging) {
      setIsDragging(false);
      setImageDragStart(null);
    }
    
    // 枠作成を確定
    if (isCreatingBox && selectedBox && creatingBoxStart) {
      const info = getImageDisplayInfo();
      if (info) {
        const currentBox = questionBoxes.find((b) => b.id === selectedBox);
        if (currentBox) {
          const boxWidth = currentBox.widthNorm * info.imageDisplayWidth;
          const boxHeight = currentBox.heightNorm * info.imageDisplayHeight;
          
          if (boxWidth >= 20 && boxHeight >= 20) {
            const finalId = `box-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            updateQuestionBoxes((boxes) =>
              boxes.map((box) => (box.id === selectedBox ? { ...box, id: finalId } : box))
            );
            setSelectedBox(finalId);
            setSelectedBoxes(new Set([finalId]));
          } else {
            updateQuestionBoxes((boxes) => boxes.filter((b) => b.id !== selectedBox));
            setSelectedBox(null);
            setSelectedBoxes(new Set());
          }
        }
      }
      setIsCreatingBox(false);
      setIsResizing(false);
      setCreatingBoxStart(null);
    }

    // 矩形選択を確定
    if (isSelecting && selectionStart && selectionEnd) {
      const info = getImageDisplayInfo();
      if (info) {
        const minX = Math.min(selectionStart.x, selectionEnd.x);
        const maxX = Math.max(selectionStart.x, selectionEnd.x);
        const minY = Math.min(selectionStart.y, selectionEnd.y);
        const maxY = Math.max(selectionStart.y, selectionEnd.y);
        
        const boxesInSelection = displayBoxes.filter((box) => {
          const boxCenterX = box.imageX + box.width / 2;
          const boxCenterY = box.imageY + box.height / 2;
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
      }
      
      setIsSelecting(false);
      setSelectionStart(null);
      setSelectionEnd(null);
    }

    setIsDragging(false);
    setIsResizing(false);
  };

  // ダブルクリックで枠作成
  const handleDoubleClickStart = (containerX: number, containerY: number) => {
    if (editingBoxId || isDragging || isResizing || isSelecting || isCreatingBox || readOnly) {
      return false;
    }

    const info = getImageDisplayInfo();
    if (!info) return false;

    const imageCoords = containerToImageCoords(containerX, containerY);
    const imageX = imageCoords.x;
    const imageY = imageCoords.y;

    // 既存の枠の上かチェック
    const clickedOnBox = displayBoxes.some((box) => {
      return (
        imageX >= box.imageX &&
        imageX <= box.imageX + box.width &&
        imageY >= box.imageY &&
        imageY <= box.imageY + box.height
      );
    });

    if (!clickedOnBox) {
      const maxNumber = questionBoxes.length > 0
        ? Math.max(...questionBoxes.map((b) => b.questionNumber))
        : 0;
      
      const initialWidth = 80;
      const initialHeight = 40;
      const clampedX = Math.max(0, Math.min(imageX, info.imageDisplayWidth - initialWidth));
      const clampedY = Math.max(0, Math.min(imageY, info.imageDisplayHeight - initialHeight));
      
      const normalized = imageToNormalized(clampedX, clampedY, initialWidth, initialHeight);
      const newBox: QuestionBox = {
        id: `box-creating-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        questionNumber: maxNumber + 1,
        ...normalized,
      };
      
      updateQuestionBoxes((boxes) => [...boxes, newBox]);
      setSelectedBox(newBox.id);
      setSelectedBoxes(new Set([newBox.id]));
      setIsCreatingBox(true);
      setCreatingBoxStart({ x: clampedX, y: clampedY });
      setIsResizing(true);
      setDragStart({ x: clampedX, y: clampedY });
      
      return true;
    }
    return false;
  };

  // 背景クリック処理
  const handleBackgroundMouseDown = (e: React.MouseEvent) => {
    // 位置調整モードでは readOnly でも処理を続行
    if (readOnly && !isPositionAdjustMode) return;
    
    const target = e.target as HTMLElement;
    if (
      target.closest('[data-box-id]') ||
      target.closest('[data-resize-handle]') ||
      editingBoxId ||
      isCreatingBox
    ) {
      return;
    }
    
    e.preventDefault();
    
    const container = containerRef.current;
    if (!container) return;
    
    const rect = container.getBoundingClientRect();
    const containerX = e.clientX - rect.left;
    const containerY = e.clientY - rect.top;
    
    // 位置補正モードの場合、画像をドラッグ
    if (isAdjustingPosition || isPositionAdjustMode) {
      setIsDragging(true);
      setImageDragStart({ x: containerX, y: containerY });
      return;
    }
    
    const imageCoords = containerToImageCoords(containerX, containerY);
    
    // ダブルクリック検知
    const now = Date.now();
    const timeSinceLastClick = now - lastClickTimeRef.current;
    const lastPos = lastClickPositionRef.current;
    const isDoubleClick = 
      timeSinceLastClick < 300 &&
      lastPos &&
      Math.abs(imageCoords.x - lastPos.x) < 10 &&
      Math.abs(imageCoords.y - lastPos.y) < 10;
    
    if (isDoubleClick) {
      const handled = handleDoubleClickStart(containerX, containerY);
      if (handled) {
        lastClickTimeRef.current = 0;
        lastClickPositionRef.current = null;
        return;
      }
    }
    
    lastClickTimeRef.current = now;
    lastClickPositionRef.current = { x: imageCoords.x, y: imageCoords.y };
    
    // 矩形選択を開始
    setIsSelecting(true);
    setSelectionStart({ x: imageCoords.x, y: imageCoords.y });
    setSelectionEnd({ x: imageCoords.x, y: imageCoords.y });
    
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
      setSelectedBoxes(new Set());
      setSelectedBox(null);
    }
  };

  // その他の関数（問番号編集、コピー/ペースト、自動検出など）は既存の実装を維持
  // ここでは主要な座標変換ロジックのみを修正

  // 問番号編集
  const handleDoubleClick = (boxId: string) => {
    if (readOnly) return;
    const box = questionBoxes.find((b) => b.id === boxId);
    if (box) {
      setEditingBoxId(boxId);
      setEditingValue(box.questionNumber.toString());
      setEditingError('');
    }
  };

  const handleQuestionNumberConfirm = (boxId: string) => {
    if (editingError) return;
    
    const num = parseInt(editingValue);
    if (isNaN(num) || num < 1) {
      setEditingError('1以上の数字を入力してください');
      return;
    }

    // 現在編集中のボックスの元の問番号を取得
    const currentBox = questionBoxes.find((b) => b.id === boxId);
    if (!currentBox) return;

    // 既存の問番号と重複していないかチェック（自分自身は除く）
    const isDuplicate = questionBoxes.some(
      (box) => box.id !== boxId && box.questionNumber === num
    );

    if (isDuplicate) {
      alert(`問番号 ${num} は既に使用されています。別の番号を入力してください。`);
      // 元の番号に戻す
      setEditingValue(currentBox.questionNumber.toString());
      setEditingError('この問番号は既に使用されています');
      return;
    }

    updateQuestionBoxes((boxes) =>
      boxes.map((box) => (box.id === boxId ? { ...box, questionNumber: num } : box))
    );
    
    setEditingBoxId(null);
    setEditingValue('');
    setEditingError('');
  };

  const handleQuestionNumberCancel = () => {
    setEditingBoxId(null);
    setEditingValue('');
    setEditingError('');
  };

  // コピー/ペースト
  const handleCopy = () => {
    // 複数選択時は複数選択のボックスをコピー、そうでなければ単一選択のボックスをコピー
    if (selectedBoxes.size > 0) {
      const boxesToCopy = questionBoxes.filter((b) => selectedBoxes.has(b.id));
      if (boxesToCopy.length > 0) {
        setCopiedBoxes(boxesToCopy);
      }
    } else if (selectedBox) {
      const box = questionBoxes.find((b) => b.id === selectedBox);
      if (box) {
        setCopiedBoxes([box]);
      }
    }
  };

  const handlePaste = () => {
    if (copiedBoxes.length === 0) return;
    const info = getImageDisplayInfo();
    if (!info) return;
    
    // 既存の問番号の最大値を取得
    const maxQuestionNumber = questionBoxes.length > 0
      ? Math.max(...questionBoxes.map((b) => b.questionNumber))
      : 0;
    
    const newBoxes = copiedBoxes.map((box, index) => {
      const offset = 20 * (index + 1);
      const newImageX = Math.min(box.xNorm * info.imageDisplayWidth + offset, info.imageDisplayWidth - box.widthNorm * info.imageDisplayWidth);
      const newImageY = Math.min(box.yNorm * info.imageDisplayHeight + offset, info.imageDisplayHeight - box.heightNorm * info.imageDisplayHeight);
      const normalized = imageToNormalized(
        newImageX,
        newImageY,
        box.widthNorm * info.imageDisplayWidth,
        box.heightNorm * info.imageDisplayHeight
      );
      return {
        ...box,
        id: `box-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
        questionNumber: maxQuestionNumber + index + 1, // 重複しない新しい問番号を割り当て
        ...normalized,
      };
    });
    
    updateQuestionBoxes((boxes) => [...boxes, ...newBoxes]);
    if (newBoxes.length > 0) {
      setSelectedBox(newBoxes[0].id);
      setSelectedBoxes(new Set([newBoxes[0].id]));
    }
  };

  const handleDelete = () => {
    // 複数選択がある場合はそれを使用、なければ単一選択を使用
    const boxesToDelete = selectedBoxes.size > 0 
      ? Array.from(selectedBoxes)
      : selectedBox 
        ? [selectedBox]
        : [];
    
    if (boxesToDelete.length === 0) return;
    
    // 2つ以上削除する場合は確認アラート
    if (boxesToDelete.length >= 2) {
      const confirmed = window.confirm(
        `${boxesToDelete.length}個の枠を削除しますか？\nこの操作は取り消せません。`
      );
      if (!confirmed) return;
    }
    
    // 選択された枠を削除
    updateQuestionBoxes((boxes) => boxes.filter((b) => !boxesToDelete.includes(b.id)));
    setSelectedBox(null);
    setSelectedBoxes(new Set());
  };

  const handleClearAll = () => {
    if (questionBoxes.length === 0) return;
    
    const confirmed = window.confirm(
      `全ての枠（${questionBoxes.length}個）を削除しますか？\nこの操作は取り消せません。`
    );
    
    if (!confirmed) return;
    
    // 全ての枠を削除
    updateQuestionBoxes(() => []);
    setSelectedBox(null);
    setSelectedBoxes(new Set());
  };

  const handleShowBoxCount = () => {
    const count = questionBoxes.length;
    const selectedCount = selectedBoxes.size > 0 ? selectedBoxes.size : (selectedBox ? 1 : 0);
    
    let message = `現在の枠の数: ${count}個`;
    if (selectedCount > 0) {
      message += `\n選択中の枠: ${selectedCount}個`;
    }
    
    // 解答テンプレートから大問情報を取得
    const template = getCurrentTemplate();
    
    // 大問・小問の内訳を表示
    const majorGroups = questionBoxes.reduce((acc, box) => {
      // まず枠自体のmajorNumberを確認
      let majorNum = box.majorNumber;
      
      // 枠にmajorNumberがない場合、解答テンプレートから対応する解答を探す
      if (majorNum === undefined && template) {
        const matchingAnswer = template.answers.find(
          (answer) => answer.questionNumber === box.questionNumber
        );
        if (matchingAnswer && matchingAnswer.majorNumber !== undefined) {
          majorNum = matchingAnswer.majorNumber;
        }
      }
      
      const key = majorNum !== undefined ? `大問${majorNum}` : 'その他';
      if (!acc[key]) acc[key] = 0;
      acc[key]++;
      return acc;
    }, {} as Record<string, number>);
    
    if (Object.keys(majorGroups).length > 0) {
      message += '\n\n【内訳】';
      // 大問番号でソート
      const sortedGroups = Object.entries(majorGroups).sort((a, b) => {
        const aNum = a[0] === 'その他' ? 999 : parseInt(a[0].replace('大問', ''));
        const bNum = b[0] === 'その他' ? 999 : parseInt(b[0].replace('大問', ''));
        return aNum - bNum;
      });
      
      sortedGroups.forEach(([key, value]) => {
        message += `\n${key}: ${value}個`;
      });
    }
    
    // 解答テンプレートがある場合は、テンプレートとの対応状況も表示
    if (template && template.answers.length > 0) {
      message += '\n\n【解答テンプレートとの対応】';
      message += `\nテンプレートの解答数: ${template.answers.length}個`;
      message += `\n枠の数: ${count}個`;
      
      if (template.answers.length !== count) {
        message += `\n⚠️ 枠の数と解答テンプレートの数が一致していません`;
      } else {
        message += `\n✓ 枠の数と解答テンプレートの数が一致しています`;
      }
    }
    
    alert(message);
  };

  // 問番号の再割当て（左上から順に1から連番で振り直す）
  const handleRenumber = () => {
    if (readOnly) return;
    
    const info = getImageDisplayInfo();
    if (!info) {
      alert('画像情報を取得できませんでした。');
      return;
    }
    
    // 正規化座標を画像座標に変換して、左上から順にソート
    const sortedBoxes = [...questionBoxes].sort((a, b) => {
      // y座標（上から下）を優先
      const aY = a.yNorm * info.imageDisplayHeight;
      const bY = b.yNorm * info.imageDisplayHeight;
      if (Math.abs(aY - bY) > 5) { // 5px以上の差があれば別の行とみなす
        return aY - bY;
      }
      // 同じ行ならx座標（左から右）でソート
      const aX = a.xNorm * info.imageDisplayWidth;
      const bX = b.xNorm * info.imageDisplayWidth;
      return aX - bX;
    });
    
    const renumberedBoxes = sortedBoxes.map((box, index) => ({
      ...box,
      questionNumber: index + 1,
    }));
    
    updateQuestionBoxes(() => renumberedBoxes);
    alert(`問番号を左上から順に1から${renumberedBoxes.length}まで再割り当てしました。`);
  };

  // 問番号の連続性をチェック（1から始まっているか、連続しているかを確認）
  const checkQuestionNumberContinuity = (): { isContinuous: boolean; missingNumbers: number[]; startsFromOne: boolean } => {
    if (questionBoxes.length === 0) {
      return { isContinuous: true, missingNumbers: [], startsFromOne: true };
    }
    
    const sortedNumbers = questionBoxes
      .map((box) => box.questionNumber)
      .sort((a, b) => a - b);
    
    // 1から始まっているかチェック
    const startsFromOne = sortedNumbers[0] === 1;
    
    // 隣り合う問番号の差が1でない場合、欠番がある
    const missingNumbers: number[] = [];
    for (let i = 0; i < sortedNumbers.length - 1; i++) {
      const current = sortedNumbers[i];
      const next = sortedNumbers[i + 1];
      if (next - current > 1) {
        // 欠番を追加（current+1 から next-1 まで）
        for (let num = current + 1; num < next; num++) {
          missingNumbers.push(num);
        }
      }
    }
    
    return {
      isContinuous: missingNumbers.length === 0 && startsFromOne,
      missingNumbers,
      startsFromOne,
    };
  };

  // 自動検出
  const handleAutoDetect = async (params?: AutoDetectParams) => {
    if (readOnly) return;
    setIsAutoDetecting(true);
    try {
      const formData = new FormData();
      formData.append('image', image.file);
      const paramsToUse = params || autoDetectParams;
      if (paramsToUse) {
        const paramsJson = JSON.stringify(paramsToUse);
        formData.append('params', paramsJson);
        console.log('[DEBUG] 送信するパラメータ:', paramsToUse);
      } else {
        console.log('[DEBUG] パラメータが設定されていません');
      }
      const response = await fetch('/api/layout/auto-detect', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'エラーが発生しました' }));
        const errorMessage = errorData.detail || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
        alert(`自動検出に失敗しました: ${errorMessage}`);
        console.error('Auto detect API error:', response.status, errorData);
        return;
      }
      
      const data = await response.json();
      // APIは normalizedBoxes を返す
      if (data.normalizedBoxes && data.normalizedBoxes.length > 0) {
        const info = getImageDisplayInfo();
        if (info) {
          // 既存の問番号の最大値を取得
          const maxQuestionNumber = questionBoxes.length > 0
            ? Math.max(...questionBoxes.map((b) => b.questionNumber))
            : 0;
          
          const boxes: QuestionBox[] = data.normalizedBoxes.map((box: any, index: number) => {
            return {
              id: `box-auto-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
              majorNumber: box.majorNumber,
              questionNumber: box.questionNumber || (maxQuestionNumber + index + 1),
              xNorm: box.xNorm,
              yNorm: box.yNorm,
              widthNorm: box.widthNorm,
              heightNorm: box.heightNorm,
            };
          });
          updateQuestionBoxes((existingBoxes) => [...existingBoxes, ...boxes]);
          alert(`${boxes.length}個の枠を自動検出しました`);
        }
      } else {
        alert('自動検出で枠が見つかりませんでした。手動で枠を作成してください。');
      }
    } catch (error) {
      console.error('Auto detect error:', error);
      alert(`自動検出中にエラーが発生しました: ${error instanceof Error ? error.message : '不明なエラー'}`);
    } finally {
      setIsAutoDetecting(false);
    }
  };

  // 類似形状検出
  const handleSimilarDetect = async () => {
    if (readOnly) return;
    if (questionBoxes.length === 0) {
      alert('テンプレートとなる枠がありません。まず枠を作成してください。');
      return;
    }
    
    setIsSimilarDetecting(true);
    try {
      const formData = new FormData();
      formData.append('image', image.file);

      // 基準とする枠（選択中の枠があればそれを優先、なければ全枠）
      const baseBoxes =
        selectedBoxes.size > 0
          ? questionBoxes.filter((box) => selectedBoxes.has(box.id))
          : questionBoxes;

      // 既存の枠をテンプレートとして送信（選択中の枠を優先）
      const templateBoxes = baseBoxes.map((box) => ({
        xNorm: box.xNorm,
        yNorm: box.yNorm,
        widthNorm: box.widthNorm,
        heightNorm: box.heightNorm,
      }));
      formData.append('templateBoxes', JSON.stringify(templateBoxes));

      // 既存の枠も送信（バックエンドでは主にログ用途／重複判定はフロントで実施）
      const existingBoxesForLog = questionBoxes.map((box) => ({
        xNorm: box.xNorm,
        yNorm: box.yNorm,
        widthNorm: box.widthNorm,
        heightNorm: box.heightNorm,
      }));
      formData.append('existingBoxes', JSON.stringify(existingBoxesForLog));
      formData.append('similarityThreshold', similarityThreshold.toString());
      
      const response = await fetch('/api/layout/similar-detect', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'エラーが発生しました' }));
        const errorMessage = errorData.detail || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
        alert(`類似形状検出に失敗しました: ${errorMessage}`);
        console.error('Similar detect API error:', response.status, errorData);
        return;
      }
      
      const data = await response.json();
      if (data.normalizedBoxes && data.normalizedBoxes.length > 0) {
        // IoUを計算する関数（シンプル版）
        const calculateIoU = (
          box1: { xNorm: number; yNorm: number; widthNorm: number; heightNorm: number },
          box2: { xNorm: number; yNorm: number; widthNorm: number; heightNorm: number },
        ): number => {
          const x1 = box1.xNorm;
          const y1 = box1.yNorm;
          const w1 = box1.widthNorm;
          const h1 = box1.heightNorm;
          const x2 = box2.xNorm;
          const y2 = box2.yNorm;
          const w2 = box2.widthNorm;
          const h2 = box2.heightNorm;

          const xi1 = Math.max(x1, x2);
          const yi1 = Math.max(y1, y2);
          const xi2 = Math.min(x1 + w1, x2 + w2);
          const yi2 = Math.min(y1 + h1, y2 + h2);

          const interArea = Math.max(0, xi2 - xi1) * Math.max(0, yi2 - yi1);
          const box1Area = w1 * h1;
          const box2Area = w2 * h2;
          const unionArea = box1Area + box2Area - interArea;

          return unionArea > 0 ? interArea / unionArea : 0;
        };

        // 既存の問番号の最大値を取得
        const maxQuestionNumber =
          questionBoxes.length > 0
            ? Math.max(...questionBoxes.map((b) => b.questionNumber))
            : 0;

        // シンプルな重複チェック：IoU が高いものだけ既存枠と重複とみなして除外
        const iouThreshold = 0.7;

        const newBoxes: QuestionBox[] = [];
        for (const box of data.normalizedBoxes) {
          let isDuplicate = false;
          for (const existingBox of questionBoxes) {
            const iou = calculateIoU(
              {
                xNorm: box.xNorm,
                yNorm: box.yNorm,
                widthNorm: box.widthNorm,
                heightNorm: box.heightNorm,
              },
              {
                xNorm: existingBox.xNorm,
                yNorm: existingBox.yNorm,
                widthNorm: existingBox.widthNorm,
                heightNorm: existingBox.heightNorm,
              },
            );

            if (iou > iouThreshold) {
              isDuplicate = true;
              break;
            }
          }

          if (!isDuplicate) {
            newBoxes.push({
              id: `box-similar-${Date.now()}-${newBoxes.length}-${Math.random()
                .toString(36)
                .substr(2, 9)}`,
              majorNumber: box.majorNumber,
              questionNumber: box.questionNumber || maxQuestionNumber + newBoxes.length + 1,
              xNorm: box.xNorm,
              yNorm: box.yNorm,
              widthNorm: box.widthNorm,
              heightNorm: box.heightNorm,
            });
          }
        }

        if (newBoxes.length > 0) {
          updateQuestionBoxes((existingBoxes) => [...existingBoxes, ...newBoxes]);
          const skippedCount = data.normalizedBoxes.length - newBoxes.length;
          if (skippedCount > 0) {
            alert(
              `${newBoxes.length}個の類似形状を検出しました（${skippedCount}個は既存の枠と重複していたためスキップ）`,
            );
          } else {
            alert(`${newBoxes.length}個の類似形状を検出しました`);
          }
        } else {
          alert(
            '新しい類似形状が見つかりませんでした。既存の枠と重複しているか、類似度閾値を調整してみてください。',
          );
        }
      } else {
        alert('類似形状が見つかりませんでした。類似度閾値を調整してみてください。');
      }
    } catch (error) {
      console.error('Similar detect error:', error);
      alert(`類似形状検出中にエラーが発生しました: ${error instanceof Error ? error.message : '不明なエラー'}`);
    } finally {
      setIsSimilarDetecting(false);
    }
  };

  // キーボードショートカット
  useEffect(() => {
    if (readOnly) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      // Undo/Redoショートカット
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z' && !e.altKey) {
        e.preventDefault();
        if (!isPositionAdjustMode) {
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z' && !e.altKey) {
        e.preventDefault();
        if (!isPositionAdjustMode) {
          handleRedo();
        }
        return;
      }
      
      if (matchesShortcut(e, shortcuts.copyBox || 'ctrl+c')) {
        e.preventDefault();
        handleCopy();
      } else if (matchesShortcut(e, shortcuts.pasteBox || 'ctrl+v')) {
        e.preventDefault();
        handlePaste();
      } else if (e.key === 'Delete' || e.key === 'Backspace' || matchesShortcut(e, shortcuts.deleteBox || 'delete')) {
        e.preventDefault();
        handleDelete();
      } else if (matchesShortcut(e, shortcuts.showBoxCount || 'ctrl+i')) {
        e.preventDefault();
        handleShowBoxCount();
      } else if (matchesShortcut(e, shortcuts.cancelEdit || 'escape')) {
        e.preventDefault();
        if (editingBoxId) {
          handleQuestionNumberCancel();
        } else {
          setSelectedBox(null);
          setSelectedBoxes(new Set());
        }
      } else if (matchesShortcut(e, shortcuts.confirmEdit || 'enter')) {
        if (editingBoxId) {
          e.preventDefault();
          handleQuestionNumberConfirm(editingBoxId);
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBox, selectedBoxes, editingBoxId, copiedBoxes, shortcuts, readOnly, questionBoxes]);

  // 切り出しプレビュー
  const [previewCrops, setPreviewCrops] = useState<Array<{
    id: string;
    majorNumber?: number;
    questionNumber: number;
    imageBase64: string;
  }>>([]);

  const handlePreviewCrops = async () => {
    if (questionBoxes.length === 0) return;
    
    const info = getImageDisplayInfo();
    if (!info) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.src = image.url;

    await new Promise((resolve) => {
      img.onload = resolve;
    });

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    ctx.drawImage(img, 0, 0);

    const crops = questionBoxes.map((box) => {
      const x = box.xNorm * img.naturalWidth;
      const y = box.yNorm * img.naturalHeight;
      const width = box.widthNorm * img.naturalWidth;
      const height = box.heightNorm * img.naturalHeight;

      const cropCanvas = document.createElement('canvas');
      const cropCtx = cropCanvas.getContext('2d');
      if (!cropCtx) return null;

      cropCanvas.width = width;
      cropCanvas.height = height;
      cropCtx.drawImage(
        canvas,
        x, y, width, height,
        0, 0, width, height
      );

      return {
        id: box.id,
        majorNumber: box.majorNumber,
        questionNumber: box.questionNumber,
        imageBase64: cropCanvas.toDataURL('image/png'),
      };
    }).filter((crop) => crop !== null) as Array<{
      id: string;
      majorNumber?: number;
      questionNumber: number;
      imageBase64: string;
    }>;

    setPreviewCrops(crops);
    previewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex flex-col h-full bg-[#1a1a1a]">
      {!readOnly && (
        <div className="px-4 py-2 border-b border-[#3a3a3a] bg-[#252525] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleAutoDetect()}
              disabled={isAutoDetecting}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-50"
            >
              {isAutoDetecting ? '検出中...' : '🔍 自動検出'}
            </button>
            <button
              onClick={() => setShowAutoDetectSettings(true)}
              disabled={isAutoDetecting || isSimilarDetecting}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-50"
              title="検出パラメータを調整"
            >
              ⚙️ 設定
            </button>
            <button
              onClick={handleSimilarDetect}
              disabled={isAutoDetecting || isSimilarDetecting || questionBoxes.length === 0}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-50"
              title="既存の枠と類似した形状を検出"
            >
              {isSimilarDetecting ? '検出中...' : '🔎 類似形状検出'}
            </button>
            <button
              onClick={handlePreviewCrops}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
            >
              📋 切り出しプレビュー
            </button>
            <button
              onClick={handleShowBoxCount}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
              title={`枠の数を確認 (${shortcuts.showBoxCount || 'Ctrl+I'})`}
            >
              📊 枠の数を確認
            </button>
            <button
              onClick={handleClearAll}
              disabled={questionBoxes.length === 0}
              className="px-3 py-1.5 text-xs bg-[#f87171] border border-[#ff8181] text-white rounded hover:bg-[#ff8181] hover:border-[#ff9999] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              title="全ての枠を削除"
            >
              🗑️ 全削除
            </button>
            <button
              onClick={handleRenumber}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
            >
              🔢 問番号を再割当て
            </button>
            {!currentImage.isTemplate && questionBoxes.length > 0 && (
              <button
                onClick={() => {
                  setIsAdjustingPosition(!isAdjustingPosition);
                  if (isAdjustingPosition) {
                    // 位置補正モードを終了
                    setIsDragging(false);
                    setImageDragStart(null);
                  }
                }}
                className={`px-3 py-1.5 text-xs border rounded transition-all ${
                  isAdjustingPosition
                    ? 'bg-[#ff764d] border-[#ff764d] text-white'
                    : 'bg-[#252525] border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#2d2d2d] hover:border-[#ff764d]'
                }`}
              >
                {isAdjustingPosition ? '位置補正中...' : '📍 位置補正'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Undo/Redoボタン */}
            <div className="flex items-center gap-1 border-r border-[#3a3a3a] pr-2 mr-2">
              <button
                onClick={() => {
                  if (historyIndex > 0 && !isPositionAdjustMode) {
                    isUndoRedoRef.current = true;
                    const prevIndex = historyIndex - 1;
                    const prevBoxes = history[prevIndex];
                    setHistoryIndex(prevIndex);
                    updateImage(image.id, { questionBoxes: [...prevBoxes] });
                  }
                }}
                disabled={historyIndex <= 0 || isPositionAdjustMode}
                className="px-2 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                title="元に戻す (Ctrl+Z)"
              >
                ↶ Undo
              </button>
              <button
                onClick={() => {
                  if (historyIndex < history.length - 1 && !isPositionAdjustMode) {
                    isUndoRedoRef.current = true;
                    const nextIndex = historyIndex + 1;
                    const nextBoxes = history[nextIndex];
                    setHistoryIndex(nextIndex);
                    updateImage(image.id, { questionBoxes: [...nextBoxes] });
                  }
                }}
                disabled={historyIndex >= history.length - 1 || isPositionAdjustMode}
                className="px-2 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                title="やり直す (Ctrl+Shift+Z)"
              >
                ↷ Redo
              </button>
            </div>
            {selectedBox && (
              <>
                <button
                  onClick={handleCopy}
                  className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                >
                  コピー
                </button>
                <button
                  onClick={handlePaste}
                  disabled={copiedBoxes.length === 0}
                  className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-50"
                >
                  貼り付け
                </button>
                <button
                  onClick={handleDelete}
                  className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                >
                  削除
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className="relative flex-1 overflow-auto bg-gray-100 dark:bg-gray-900"
        style={{ minHeight: '600px' }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onMouseDown={handleBackgroundMouseDown}
        onDragStart={(e) => e.preventDefault()}
      >
        {/* px目盛り */}
        {(() => {
          const info = getImageDisplayInfo();
          if (!info) return null;
          return (
            <PixelRuler
              imageDisplayWidth={info.imageDisplayWidth}
              imageDisplayHeight={info.imageDisplayHeight}
              imageOffsetX={info.imageOffsetX}
              imageOffsetY={info.imageOffsetY}
              naturalWidth={info.naturalWidth}
              naturalHeight={info.naturalHeight}
              containerWidth={info.containerWidth}
              containerHeight={info.containerHeight}
            />
          );
        })()}
        
        <Image
          src={image.url}
          alt="レイアウト編集"
          fill
          className={`object-contain select-none ${
            (isAdjustingPosition || isPositionAdjustMode) ? 'cursor-move' : 'pointer-events-none'
          }`}
          style={(() => {
            const style: React.CSSProperties = {};
            
            // 位置調整モードでのオフセット適用
            if ((isAdjustingPosition || isPositionAdjustMode) && currentImage.layoutOffset) {
              const offset = currentImage.layoutOffset;
              if (isPositionAdjustMode) {
                // 位置調整モード：ピクセル単位
                style.transform = `translate(${offset.x || 0}px, ${offset.y || 0}px)`;
              } else {
                // 通常モード：パーセンテージ
                style.transform = `translate(${(offset.x || 0) * 100}%, ${(offset.y || 0) * 100}%)`;
              }
            }
            
            // 回転の適用
            if (currentImage.rotation) {
              const rotation = currentImage.rotation;
              if (style.transform) {
                style.transform += ` rotate(${rotation}deg)`;
              } else {
                style.transform = `rotate(${rotation}deg)`;
              }
            }
            
            return Object.keys(style).length > 0 ? style : undefined;
          })()}
          unoptimized
          draggable={false}
        />

        {/* スナップガイドライン */}
        {snapGuide && (() => {
          const info = getImageDisplayInfo();
          if (!info) return null;
          
          if (snapGuide.type === 'vertical' && snapGuide.x !== undefined) {
            const containerX = imageToContainerCoords(snapGuide.x, 0).x;
            return (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#ff764d] pointer-events-none z-50"
                style={{
                  left: `${containerX}px`,
                }}
              />
            );
          } else if (snapGuide.type === 'horizontal' && snapGuide.y !== undefined) {
            const containerY = imageToContainerCoords(0, snapGuide.y).y;
            return (
              <div
                className="absolute left-0 right-0 h-0.5 bg-[#ff764d] pointer-events-none z-50"
                style={{
                  top: `${containerY}px`,
                }}
              />
            );
          }
          return null;
        })()}

        {/* 矩形選択のUI */}
        {isSelecting && selectionStart && selectionEnd && (() => {
          const startContainer = imageToContainerCoords(selectionStart.x, selectionStart.y);
          const endContainer = imageToContainerCoords(selectionEnd.x, selectionEnd.y);
          return (
            <div
              className="absolute border-2 border-blue-400 bg-blue-200/20 pointer-events-none z-30"
              style={{
                left: `${Math.min(startContainer.x, endContainer.x)}px`,
                top: `${Math.min(startContainer.y, endContainer.y)}px`,
                width: `${Math.abs(endContainer.x - startContainer.x)}px`,
                height: `${Math.abs(endContainer.y - startContainer.y)}px`,
              }}
            />
          );
        })()}

        {/* 枠の表示 */}
        {displayBoxes.map((box) => {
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
              } ${isPositionAdjustMode ? 'cursor-default pointer-events-none' : 'cursor-move'}`}
              style={{
                left: `${box.x}px`,
                top: `${box.y}px`,
                width: `${box.width}px`,
                height: `${box.height}px`,
              }}
              onMouseDown={(e) => {
                if (!isPositionAdjustMode) {
                  handleBoxMouseDown(e, box.id);
                }
              }}
              onDoubleClick={(e) => {
                if (!isPositionAdjustMode) {
                  e.stopPropagation();
                  handleDoubleClick(box.id);
                }
              }}
            >
              {/* 問番号ラベル */}
              <div className="absolute top-0 left-0 pointer-events-none z-20">
                {editingBoxId === box.id ? (
                  <input
                    ref={inputRef}
                    type="number"
                    min="1"
                    value={editingValue}
                    onChange={(e) => {
                      setEditingValue(e.target.value);
                      if (editingError) setEditingError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        handleQuestionNumberConfirm(box.id);
                      } else if (matchesShortcut(e, shortcuts.cancelEdit || 'escape')) {
                        e.preventDefault();
                        e.stopPropagation();
                        handleQuestionNumberCancel();
                      }
                    }}
                    onBlur={() => {
                      // Enterキーで確定するため、onBlurでは確定しない
                      // エラーがある場合はキャンセル、ない場合はそのまま確定（既存の動作を維持）
                      if (editingError) {
                        handleQuestionNumberCancel();
                      } else {
                        handleQuestionNumberConfirm(box.id);
                      }
                    }}
                    className="absolute top-0 left-0 bg-[#ff764d] text-white text-[10px] px-1 py-0.5 rounded z-30 pointer-events-auto"
                    style={{ minWidth: '30px' }}
                    autoFocus
                  />
                ) : (
                  <span className="absolute top-0 left-0 bg-black/50 text-white text-[10px] px-1 py-0.5 rounded">
                    {questionLabel}
                  </span>
                )}
              </div>

              {/* リサイズハンドル */}
              {!readOnly && selectedBoxes.has(box.id) && (
                <div
                  data-resize-handle
                  className="absolute bottom-0 right-0 w-3 h-3 bg-blue-500 border border-white cursor-se-resize z-40"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    handleBoxMouseDown(e, box.id, true);
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* 切り出しプレビュー */}
      {previewCrops.length > 0 && (
        <div ref={previewSectionRef} className="border-t border-[#3a3a3a] bg-[#252525] p-4 overflow-y-auto max-h-64">
          <h3 className="text-xs font-semibold text-[#e0e0e0] mb-2">切り出しプレビュー</h3>
          <div className="grid grid-cols-4 gap-2">
            {previewCrops.map((crop) => (
              <div key={crop.id} className="relative">
                <img
                  src={crop.imageBase64}
                  alt={`問${crop.questionNumber}`}
                  className="w-full h-auto border border-[#3a3a3a] rounded"
                />
                <div className="absolute top-0 left-0 bg-black/70 text-white text-[10px] px-1 py-0.5 rounded">
                  {crop.majorNumber !== undefined
                    ? `大問${crop.majorNumber} (${crop.questionNumber})`
                    : `問${crop.questionNumber}`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {showAutoDetectSettings && (
        <AutoDetectSettings
          onClose={() => setShowAutoDetectSettings(false)}
          onApply={(params) => {
            setAutoDetectParams(params);
            handleAutoDetect(params);
          }}
          initialParams={autoDetectParams || undefined}
        />
      )}
    </div>
  );
}
