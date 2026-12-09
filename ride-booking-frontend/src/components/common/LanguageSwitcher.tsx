import { Globe } from "lucide-react";
import { LANGUAGE_OPTIONS, useLanguageStore, type AppLanguage } from "@/store/languageStore";

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguageStore();
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs">
      <Globe className="h-3.5 w-3.5 text-[#FACC15]" />
      <select
        aria-label="App language"
        value={language}
        onChange={(e) => setLanguage(e.target.value as AppLanguage)}
        className="cursor-pointer bg-transparent text-xs font-medium text-zinc-200 outline-none"
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className="bg-zinc-950 text-zinc-100">
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
