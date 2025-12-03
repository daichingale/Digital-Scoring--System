import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AnswerItem {
  majorNumber?: number; // 大問番号
  questionNumber: number; // 小問番号（または問題番号）
  answer: string;
  points?: number; // 配点（省略時は1点）
}

export interface AnswerTemplate {
  id: string;
  name: string;
  description?: string;
  answers: AnswerItem[];
  totalPoints: number;
  createdAt: Date;
  updatedAt: Date;
  userId?: string; // ユーザーID（データ分離用）
}

interface AnswerTemplateState {
  templates: AnswerTemplate[];
  currentTemplateId: string | null;
  addTemplate: (template: Omit<AnswerTemplate, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateTemplate: (id: string, updates: Partial<AnswerTemplate>) => void;
  deleteTemplate: (id: string) => void;
  setCurrentTemplate: (id: string | null) => void;
  getCurrentTemplate: () => AnswerTemplate | null;
}

export const useAnswerTemplateStore = create<AnswerTemplateState>()(
  persist(
    (set, get) => ({
      templates: [],
      currentTemplateId: null,
      
      addTemplate: (template) => {
        const newTemplate: AnswerTemplate = {
          ...template,
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        set((state) => ({
          templates: [...state.templates, newTemplate],
        }));
      },
      
      updateTemplate: (id, updates) => {
        set((state) => ({
          templates: state.templates.map((template) =>
            template.id === id
              ? { ...template, ...updates, updatedAt: new Date() }
              : template
          ),
        }));
      },
      
      deleteTemplate: (id) => {
        set((state) => ({
          templates: state.templates.filter((template) => template.id !== id),
          currentTemplateId: state.currentTemplateId === id ? null : state.currentTemplateId,
        }));
      },
      
      setCurrentTemplate: (id) => {
        set({ currentTemplateId: id });
      },
      
      getCurrentTemplate: () => {
        const state = get();
        if (!state.currentTemplateId) return null;
        return state.templates.find((t) => t.id === state.currentTemplateId) || null;
      },
    }),
    {
      name: 'answer-template-storage',
    }
  )
);

