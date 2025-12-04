import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface QuestionBox {
  id: string;
  majorNumber?: number;
  questionNumber: number;
  // 正規化座標（0-1の範囲、画像の実際のサイズに対する相対座標）
  xNorm: number;
  yNorm: number;
  widthNorm: number;
  heightNorm: number;
}

export interface ScoringImage {
  id: string;
  file: File;
  url: string;
  // 元のファイル（補正前の状態を保持）
  originalFile?: File;
  originalUrl?: string;
  // 補正が適用されているかどうか
  isProcessed?: boolean;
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
  userId?: string;         // ユーザーID（データ分離用）
  // レイアウト編集の状態（全画面と通常表示で共有）
  questionBoxes?: QuestionBox[];
  // 見本画像フラグ（解答付き解答用紙）
  isTemplate?: boolean;
  // 位置補正オフセット（見本の枠を適用した際のズレ補正用）
  layoutOffset?: { x: number; y: number }; // 正規化座標でのオフセット
  // ページ番号（見本画像: 1, 2, 3... / 生徒画像: アップロード時に設定）
  pageNumber?: number;
}

interface ScoringState {
  images: ScoringImage[];
  currentImageId: string | null;
  isLoading: boolean;
  addImages: (files: File[]) => Promise<void>;
  removeImage: (id: string) => void;
  setCurrentImage: (id: string | null) => void;
  updateImage: (id: string, updates: Partial<ScoringImage>) => void;
  restoreOriginalImage: (id: string) => void; // 元の画像に戻す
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
        // ユーザーIDを取得（クライアントサイドでのみ利用可能）
        const userId = typeof window !== 'undefined' 
          ? (await import('next-auth/react')).getSession().then(s => (s?.data?.user as any)?.id || null).catch(() => null)
          : null;
        const resolvedUserId = userId ? await userId : null;
        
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
              userId: resolvedUserId || undefined,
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
          if (image.originalUrl) {
            URL.revokeObjectURL(image.originalUrl);
          }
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
      
      restoreOriginalImage: (id) => {
        const image = get().images.find((img) => img.id === id);
        if (!image || !image.originalFile || !image.originalUrl) {
          return; // 元の画像がない場合は何もしない
        }

        // 現在のURLを解放
        URL.revokeObjectURL(image.url);

        // 元のファイルとURLに戻す
        set((state) => ({
          images: state.images.map((img) =>
            img.id === id
              ? {
                  ...img,
                  file: image.originalFile!,
                  url: image.originalUrl!,
                  originalFile: undefined,
                  originalUrl: undefined,
                  isProcessed: false,
                }
              : img
          ),
        }));
      },
      
      clearAll: () => {
        get().images.forEach((img) => {
          URL.revokeObjectURL(img.url);
          if (img.originalUrl) {
            URL.revokeObjectURL(img.originalUrl);
          }
        });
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

