import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { TRANSLATIONS, type AppLanguage, type MobileTranslations } from "../i18n/translations";

const LANG_KEY = "rydr_mobile_language";

interface LanguageState {
  language: AppLanguage;
  hydrated: boolean;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  hydrateLanguage: () => Promise<void>;
}

export const useLanguageStore = create<LanguageState>((set) => ({
  language: "en",
  hydrated: false,

  setLanguage: async (language) => {
    set({ language });
    try {
      await SecureStore.setItemAsync(LANG_KEY, language);
    } catch {
      // ignore storage errors
    }
  },

  hydrateLanguage: async () => {
    try {
      const saved = await SecureStore.getItemAsync(LANG_KEY);
      if (saved === "en" || saved === "hi" || saved === "pa") {
        set({ language: saved, hydrated: true });
        return;
      }
    } catch {
      // ignore
    }
    set({ hydrated: true });
  },
}));

export function useT(): MobileTranslations {
  const language = useLanguageStore((s) => s.language);
  return TRANSLATIONS[language];
}
