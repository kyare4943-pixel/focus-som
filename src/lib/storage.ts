import type { StateStorage } from "zustand/middleware";

/**
 * MMKV-backed key/value storage with graceful fallbacks:
 * - Native (dev build): real MMKV
 * - Web: MMKV's localStorage adapter
 * - Expo Go (no native module): in-memory Map so the app still runs
 */
interface KV {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  delete(key: string): void;
}

function createMemoryKV(): KV {
  const map = new Map<string, string>();
  return {
    getString: (k) => map.get(k),
    set: (k, v) => {
      map.set(k, v);
    },
    delete: (k) => {
      map.delete(k);
    },
  };
}

function createKV(): KV {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { createMMKV } = require("react-native-mmkv") as typeof import("react-native-mmkv");
    const mmkv = createMMKV({ id: "focus-app" });
    return {
      getString: (k) => mmkv.getString(k),
      set: (k, v) => mmkv.set(k, v),
      delete: (k) => {
        mmkv.remove(k);
      },
    };
  } catch {
    return createMemoryKV();
  }
}

export const kv: KV = createKV();

/** Zustand persist adapter */
export const zustandStorage: StateStorage = {
  getItem: (name) => kv.getString(name) ?? null,
  setItem: (name, value) => kv.set(name, value),
  removeItem: (name) => kv.delete(name),
};

/** Supabase auth storage adapter */
export const supabaseStorage = {
  getItem: (key: string) => Promise.resolve(kv.getString(key) ?? null),
  setItem: (key: string, value: string) => {
    kv.set(key, value);
    return Promise.resolve();
  },
  removeItem: (key: string) => {
    kv.delete(key);
    return Promise.resolve();
  },
};
