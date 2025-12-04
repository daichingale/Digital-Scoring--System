import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ScoringResult } from '@/app/lib/scoring/autoScore';

export interface ResultRecord {
  id: string; // 内部ID
  imageId: string;
  className?: string;
  studentNumber?: number;
  studentName?: string;
  testName?: string;
  examDate?: string;
  templateId?: string | null;
  totalPoints: number;
  earnedPoints: number;
  percentage: number;
  scoredAt: string; // ISO文字列
  userId?: string; // ユーザーID（データ分離用）
  questionResults?: ScoringResult[]; // 問題ごとの詳細
}

interface ResultState {
  results: ResultRecord[];
  upsertResult: (record: Omit<ResultRecord, 'id'> & { id?: string }) => void;
  clearAll: () => void;
}

export const useResultStore = create<ResultState>()(
  persist(
    (set, get) => ({
      results: [],
      upsertResult: (record) => {
        set((state) => {
          const existingIndex = state.results.findIndex(
            (r) => r.imageId === record.imageId,
          );

          const base: ResultRecord = {
            ...record,
            id:
              record.id ||
              state.results[existingIndex]?.id ||
              `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          };

          if (existingIndex >= 0) {
            const updated = [...state.results];
            updated[existingIndex] = {
              ...updated[existingIndex],
              ...base,
            };
            return { results: updated };
          }

          return { results: [...state.results, base] };
        });
      },
      clearAll: () => set({ results: [] }),
    }),
    {
      name: 'result-storage',
    },
  ),
);





