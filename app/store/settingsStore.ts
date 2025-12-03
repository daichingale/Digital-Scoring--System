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
  ocrCacheExpiryDays: number; // OCRキャッシュの有効期限（日数）
  updateShortcut: (action: string, key: string) => void;
  setOCRProvider: (provider: SettingsState['ocrProvider']) => void;
  setAutoOCR: (enabled: boolean) => void;
  setImageQuality: (quality: SettingsState['imageQuality']) => void;
  setOCRCacheExpiryDays: (days: number) => void;
}

const defaultShortcuts: ShortcutConfig = {
  nextImage: 'arrowright',
  prevImage: 'arrowleft',
  saveScore: 'ctrl+s',
  copyBox: 'ctrl+c',
  pasteBox: 'ctrl+v',
  deleteBox: 'delete',
  rotateLeft: 'r',
  rotateRight: 'shift+r',
  cancelEdit: 'escape',
  confirmEdit: 'enter',
  deleteImage: 'delete',
  toggleOCR: 'ctrl+o',
  zoomIn: 'ctrl+plus',
  zoomOut: 'ctrl+minus',
  showBoxCount: 'ctrl+i',
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      shortcuts: defaultShortcuts,
      ocrProvider: 'tesseract',
      autoOCR: false,
      imageQuality: 'medium',
      ocrCacheExpiryDays: 30, // デフォルト30日
      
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
      
      setOCRCacheExpiryDays: (days) => {
        set({ ocrCacheExpiryDays: days });
      },
    }),
    {
      name: 'settings-storage',
    }
  )
);


