import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type TestType = 'regular' | 'periodic' | 'achievement' | 'custom';

export interface ThreePerspectivesConfig {
  enabled: boolean;
  knowledge: number; // 知識・技能の配点
  thinking: number; // 思考・判断・表現の配点
  attitude: number; // 主体的に学習に取り組む態度の配点
}

export interface TestConfig {
  id: string;
  imageId: string; // どの画像に対する設定か
  testType: TestType;
  totalPoints: number; // 合計点
  questionPoints: Array<{
    questionNumber: number;
    majorNumber?: number;
    points: number;
  }>;
  threePerspectives?: ThreePerspectivesConfig;
  createdAt: Date;
  updatedAt: Date;
  userId?: string;
}

interface TestConfigState {
  configs: TestConfig[];
  addConfig: (config: Omit<TestConfig, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateConfig: (id: string, updates: Partial<TestConfig>) => void;
  getConfigByImageId: (imageId: string) => TestConfig | null;
  deleteConfig: (id: string) => void;
}

export const useTestConfigStore = create<TestConfigState>()(
  persist(
    (set, get) => ({
      configs: [],
      
      addConfig: (config) => {
        const newConfig: TestConfig = {
          ...config,
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        set((state) => ({
          configs: [...state.configs, newConfig],
        }));
      },
      
      updateConfig: (id, updates) => {
        set((state) => ({
          configs: state.configs.map((config) =>
            config.id === id
              ? { ...config, ...updates, updatedAt: new Date() }
              : config
          ),
        }));
      },
      
      getConfigByImageId: (imageId) => {
        const state = get();
        return state.configs.find((config) => config.imageId === imageId) || null;
      },
      
      deleteConfig: (id) => {
        set((state) => ({
          configs: state.configs.filter((config) => config.id !== id),
        }));
      },
    }),
    {
      name: 'test-config-storage',
    }
  )
);

