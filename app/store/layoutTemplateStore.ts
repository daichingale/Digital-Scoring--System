import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface NormalizedBox {
  id: string;
  majorNumber?: number;
  questionNumber: number;
  xNorm: number;
  yNorm: number;
  widthNorm: number;
  heightNorm: number;
}

export interface LayoutTemplate {
  id: string;
  name: string;
  createdAt: Date;
  normalizedBoxes: NormalizedBox[];
  userId?: string; // ユーザーID（データ分離用）
}

interface LayoutTemplateState {
  templates: LayoutTemplate[];
  currentTemplateId: string | null;
  saveTemplate: (name: string, normalizedBoxes: NormalizedBox[]) => string;
  deleteTemplate: (id: string) => void;
  setCurrentTemplate: (id: string | null) => void;
  getTemplate: (id: string) => LayoutTemplate | undefined;
}

export const useLayoutTemplateStore = create<LayoutTemplateState>()(
  persist(
    (set, get) => ({
      templates: [],
      currentTemplateId: null,

      saveTemplate: (name, normalizedBoxes, userId?: string) => {
        const id = `layout-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const template: LayoutTemplate = {
          id,
          name,
          createdAt: new Date(),
          normalizedBoxes,
          userId: userId || undefined,
        };
        set((state) => ({
          templates: [...state.templates, template],
          currentTemplateId: id,
        }));
        return id;
      },

      deleteTemplate: (id) => {
        set((state) => ({
          templates: state.templates.filter((t) => t.id !== id),
          currentTemplateId:
            state.currentTemplateId === id ? null : state.currentTemplateId,
        }));
      },

      setCurrentTemplate: (id) => {
        set({ currentTemplateId: id });
      },

      getTemplate: (id) => {
        return get().templates.find((t) => t.id === id);
      },
    }),
    {
      name: 'layout-template-storage',
    }
  )
);

