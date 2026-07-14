import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { Platform } from "react-native";
import { useSettingsStore } from "../stores/settings";

let ready = false;

async function ensureAudioMode(): Promise<void> {
  if (ready || Platform.OS === "web") {
    ready = true;
    return;
  }
  try {
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch {
    // non-fatal
  }
  ready = true;
}

export async function playChime(): Promise<void> {
  if (!useSettingsStore.getState().soundEnabled) return;
  try {
    await ensureAudioMode();
    // A fresh short-lived player avoids replay/seek state issues.
    const player = createAudioPlayer(require("../../assets/sounds/chime.wav"));
    player.play();
    setTimeout(() => {
      try {
        player.remove();
      } catch {
        // already released
      }
    }, 2500);
  } catch {
    // sound is best-effort
  }
}
