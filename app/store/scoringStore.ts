import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ScoringImage {
  id: string;
  file: File;
  url: string;
  // 回転角度（度数法, 0 / 90 / 180 / 270）
  rotation?: number;
  ocrResult?: string;
  score?: number;
  notes?: string;
  processedAt?: Date;
  // 自動採点・手動調整の詳細を保存（型はスコアリングモジュール側で定義）
  scoringDetails?: unknown;
  // メタ情報（サイドバーで編集）
  className?: string;      // クラス（例: 1年A組）
  studentNumber?: number;  // 番号
  studentName?: string;    // 氏名（任意）
  testName?: string;       // テスト名（例: 数学中間）
  examDate?: string;       // 実施日（YYYY-MM-DD）
}

interface ScoringState {
  images: ScoringImage[];
  currentImageId: string | null;
  isLoading: boolean;
  addImages: (files: File[]) => Promise<void>;
  removeImage: (id: string) => void;
  setCurrentImage: (id: string | null) => void;
  updateImage: (id: string, updates: Partial<ScoringImage>) => void;
  clearAll: () => void;
}

export const useScoringStore = create<ScoringState>()(
  persist(
    (set, get) => ({
      images: [],
      currentImageId: null,
      isLoading: false,
      
      addImages: async (files) => {
        set({ isLoading: true });
        const newImages: ScoringImage[] = await Promise.all(
          files.map(async (file) => {
            const id = `${Date.now()}-${Math.random()
              .toString(36)
              .substr(2, 9)}`;
            const url = URL.createObjectURL(file);
            return {
              id,
              file,
              url,
              rotation: 0,
            };
          }),
        );
        set((state) => {
          const combined = [...state.images, ...newImages];
          const hadNoImagesBefore = state.images.length === 0;
          return {
            images: combined,
            isLoading: false,
            // これまで画像がなかった場合は、先頭の画像を自動選択
            currentImageId:
              hadNoImagesBefore && newImages[0]
                ? newImages[0].id
                : state.currentImageId,
          };
        });
      },
      
      removeImage: (id) => {
        const image = get().images.find((img) => img.id === id);
        if (image) {
          URL.revokeObjectURL(image.url);
        }
        set((state) => ({
          images: state.images.filter((img) => img.id !== id),
          currentImageId: state.currentImageId === id ? null : state.currentImageId,
        }));
      },
      
      setCurrentImage: (id) => {
        set({ currentImageId: id });
      },
      
      updateImage: (id, updates) => {
        set((state) => ({
          images: state.images.map((img) =>
            img.id === id ? { ...img, ...updates } : img
          ),
        }));
      },
      
      clearAll: () => {
        get().images.forEach((img) => URL.revokeObjectURL(img.url));
        set({ images: [], currentImageId: null });
      },
    }),
    {
      name: 'scoring-storage',
      // Fileオブジェクトは永続化できないため、imagesは永続化しない
      partialize: (state) => ({
        currentImageId: state.currentImageId,
        // imagesは永続化しない（Fileオブジェクトのため）
      }),
    }
  )
);

