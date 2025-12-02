import { useEffect } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useScoringStore } from '@/app/store/scoringStore';
import { useSettingsStore } from '@/app/store/settingsStore';

/**
 * ショートカットキーのカスタムフック
 */
export function useShortcuts() {
  const {
    images,
    currentImageId,
    setCurrentImage,
    removeImage,
    updateImage,
  } = useScoringStore();
  const { shortcuts } = useSettingsStore();

  const currentIndex = images.findIndex((img) => img.id === currentImageId);
  const currentImage = currentImageId
    ? images.find((img) => img.id === currentImageId)
    : null;

  // 次の画像
  useHotkeys(
    shortcuts.nextImage,
    () => {
      if (currentIndex < images.length - 1) {
        setCurrentImage(images[currentIndex + 1].id);
      }
    },
    { enableOnFormTags: true }
  );

  // 前の画像
  useHotkeys(
    shortcuts.prevImage,
    () => {
      if (currentIndex > 0) {
        setCurrentImage(images[currentIndex - 1].id);
      }
    },
    { enableOnFormTags: true }
  );

  // 画像削除 - 無効化（ボタンからのみ削除可能）
  // useHotkeys(
  //   shortcuts.deleteImage,
  //   () => {
  //     if (currentImageId) {
  //       removeImage(currentImageId);
  //     }
  //   },
  //   { enableOnFormTags: true }
  // );

  // スコア保存（Ctrl+S）
  useHotkeys(
    shortcuts.saveScore,
    (e) => {
      e.preventDefault();
      // 保存処理は後で実装
      console.log('スコアを保存しました');
    },
    { enableOnFormTags: true }
  );

  return {
    currentImage,
    currentIndex,
    totalImages: images.length,
  };
}


