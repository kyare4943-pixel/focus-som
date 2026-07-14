import React from "react";
import { Redirect } from "expo-router";
import { useAuthStore } from "../src/stores/auth";
import { isSupabaseConfigured } from "../src/lib/supabase";

export default function Index() {
  const { session, guestMode, initialized } = useAuthStore();

  if (!initialized) return null;
  if (session || guestMode || !isSupabaseConfigured) {
    return <Redirect href="/(tabs)" />;
  }
  return <Redirect href="/(auth)/sign-in" />;
}
