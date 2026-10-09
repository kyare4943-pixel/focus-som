import React from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";

import { changeLanguage, isRTL, LANGUAGES } from "../../i18n";
import { useSettingsStore } from "../../stores/settings";
import { hapticSelect } from "../../lib/haptics";
import type { Language } from "../../types/models";

/**
 * Compact flag-pill language picker shown on the auth screens, so a new user
 * can set their language before ever signing in (Settings only exists once
 * you're past the auth gate).
 */
export function LanguageSwitcher() {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);

  const onPick = async (lang: Language) => {
    if (lang === language) return;
    hapticSelect();
    const wasRTL = isRTL(language);
    setLanguage(lang);
    await changeLanguage(lang);
    if (Platform.OS !== "web" && isRTL(lang) !== wasRTL) {
      Alert.alert(t("settings.language"), t("settings.rtlNote"));
    }
  };

  return (
    <Animated.View entering={FadeIn.duration(400)} className="mb-6 items-center">
      <View
        className="flex-row items-center justify-center gap-2 self-center rounded-full border border-line-light bg-card-light/70 p-1 dark:border-line-dark dark:bg-card-dark/70"
        style={{ flexDirection: "row" }}
      >
        {LANGUAGES.map((lang) => {
          const active = lang.code === language;
          return (
            <Pressable
              key={lang.code}
              onPress={() => void onPick(lang.code)}
              className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${
                active ? "bg-primary" : ""
              }`}
              style={{ flexDirection: "row" }}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={lang.label}
            >
              <Text className="text-[15px]">{lang.flag}</Text>
              {active ? (
                <Text className="text-[12px] font-semibold text-white">{lang.label}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}
