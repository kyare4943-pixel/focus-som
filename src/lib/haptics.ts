import { Platform } from "react-native";
import * as Haptics from "expo-haptics";
import { useSettingsStore } from "../stores/settings";

function enabled(): boolean {
  return useSettingsStore.getState().vibrationEnabled;
}

export function hapticTap(): void {
  if (Platform.OS === "web" || !enabled()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function hapticSelect(): void {
  if (Platform.OS === "web" || !enabled()) return;
  void Haptics.selectionAsync();
}

export function hapticSuccess(): void {
  if (!enabled()) return;
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(200);
    }
    return;
  }
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function hapticWarning(): void {
  if (Platform.OS === "web" || !enabled()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}
