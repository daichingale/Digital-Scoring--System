import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ShortcutConfig {
  [key: string]: string; // action: key combination
}

interface SettingsState {
  shortcuts: ShortcutConfig;
  ocrProvider: 'tesseract' | 'google-cloud' | 'aws';
  autoOCR: boolean;
  imageQuality: 'low' | 'medium' | 'high';
  updateShortcut: (action: string, key: string) => void;
  setOCRProvider: (provider: SettingsState['ocrProvider']) => void;
  setAutoOCR: (enabled: boolean) => void;
  setImageQuality: (quality: SettingsState['imageQuality']) => void;
}

const defaultShortcuts: ShortcutConfig = {
  nextImage: 'ArrowRight',
  prevImage: 'ArrowLeft',
  saveScore: 'Ctrl+S',
  deleteImage: 'Delete',
  toggleOCR: 'Ctrl+O',
  zoomIn: 'Ctrl+Plus',
  zoomOut: 'Ctrl+Minus',
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      shortcuts: defaultShortcuts,
      ocrProvider: 'tesseract',
      autoOCR: false,
      imageQuality: 'medium',
      
      updateShortcut: (action, key) => {
        set((state) => ({
          shortcuts: { ...state.shortcuts, [action]: key },
        }));
      },
      
      setOCRProvider: (provider) => {
        set({ ocrProvider: provider });
      },
      
      setAutoOCR: (enabled) => {
        set({ autoOCR: enabled });
      },
      
      setImageQuality: (quality) => {
        set({ imageQuality: quality });
      },
    }),
    {
      name: 'settings-storage',
    }
  )
);


