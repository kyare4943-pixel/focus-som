import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import { kv } from "../lib/storage";
import type { Profile } from "../types/models";

const GUEST_KEY = "focus-guest-mode";

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  /** true once the initial getSession() resolved */
  initialized: boolean;
  guestMode: boolean;

  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setInitialized: () => void;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  profile: null,
  initialized: false,
  guestMode: kv.getString(GUEST_KEY) === "1",

  setSession: (session) => set({ session }),
  setProfile: (profile) => set({ profile }),
  setInitialized: () => set({ initialized: true }),
  enterGuestMode: () => {
    kv.set(GUEST_KEY, "1");
    set({ guestMode: true });
  },
  exitGuestMode: () => {
    kv.delete(GUEST_KEY);
    set({ guestMode: false });
  },
}));

export function displayName(state: Pick<AuthState, "session" | "profile">): string | null {
  return (
    state.profile?.fullName ??
    (state.session?.user.user_metadata?.full_name as string | undefined) ??
    state.session?.user.email?.split("@")[0] ??
    null
  );
}
