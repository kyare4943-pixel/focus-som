import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "expo-localization";
import { I18nManager, Platform } from "react-native";
import type { Language } from "../types/models";
import { en } from "./en";
import { so } from "./so";
import { ar } from "./ar";

export const LANGUAGES: { code: Language; label: string; flag: string }[] = [
  { code: "so", label: "Soomaali", flag: "🇸🇴" },
  { code: "en", label: "English", flag: "🇺🇸" },
  { code: "ar", label: "العربية", flag: "🇸🇦" },
];

export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? "en";
  if (code === "so" || code === "ar") return code;
  return "en";
}

export function isRTL(lang: Language): boolean {
  return lang === "ar";
}

/** Apply layout direction. Native needs an app restart for a full flip. */
export function applyDirection(lang: Language): void {
  const rtl = isRTL(lang);
  if (Platform.OS === "web") {
    if (typeof document !== "undefined") {
      document.documentElement.dir = rtl ? "rtl" : "ltr";
      document.documentElement.lang = lang;
    }
    return;
  }
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
  }
}

export function initI18n(initial: Language): void {
  if (i18n.isInitialized) return;
  void i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      so: { translation: so },
      ar: { translation: ar },
    },
    lng: initial,
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    returnObjects: true,
    compatibilityJSON: "v4",
  });
  applyDirection(initial);
}

export async function changeLanguage(lang: Language): Promise<void> {
  await i18n.changeLanguage(lang);
  applyDirection(lang);
}

export default i18n;
