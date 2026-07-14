import { useEffect } from "react";
import { Appearance, Platform } from "react-native";
import { colorScheme as nativewindScheme } from "nativewind";
import { useSettingsStore } from "../stores/settings";

function resolve(pref: "light" | "dark" | "system"): "light" | "dark" {
  if (pref === "system") {
    return Appearance.getColorScheme() === "dark" ? "dark" : "light";
  }
  return pref;
}

function apply(pref: "light" | "dark" | "system"): void {
  const resolved = resolve(pref);
  nativewindScheme.set(pref);
  if (Platform.OS === "web" && typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", resolved === "dark");
    document.documentElement.style.colorScheme = resolved;
  }
}

/** Keeps NativeWind + the DOM in sync with the theme preference. */
export function useThemeController(): "light" | "dark" {
  const pref = useSettingsStore((s) => s.theme);

  useEffect(() => {
    apply(pref);
    if (pref !== "system") return;
    const sub = Appearance.addChangeListener(() => apply("system"));
    return () => sub.remove();
  }, [pref]);

  return resolve(pref);
}
