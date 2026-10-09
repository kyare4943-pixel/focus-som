import "react-native-gesture-handler";
import "../global.css";
import React, { useEffect, useState } from "react";
import { Platform } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import * as Linking from "expo-linking";

import { initI18n } from "../src/i18n";
import { useSettingsStore } from "../src/stores/settings";
import { useAuthStore } from "../src/stores/auth";
import { isSupabaseConfigured, supabase } from "../src/lib/supabase";
import {
  flushQueue,
  pullAll,
  setOnline,
  subscribeRealtime,
  unsubscribeRealtime,
  watchSettingsForSync,
} from "../src/sync/engine";
import { createSessionFromUrl } from "../src/lib/authActions";
import { pullSubscription } from "../src/lib/payments";
import { useSubscriptionStore } from "../src/stores/subscription";
import { PAYMENTS_ENABLED } from "../src/config/features";
import { configureNotificationHandler } from "../src/lib/notifications";
import { useThemeController } from "../src/theme/useThemeController";
import { useTimerHeartbeat } from "../src/hooks/useTimerHeartbeat";
import { useAppMonitor } from "../src/hooks/useAppMonitor";

// Settings hydrate synchronously from MMKV, so language is ready immediately.
initI18n(useSettingsStore.getState().language);
configureNotificationHandler();

// When payments are disabled (Play build) nothing needs checking.
if (!PAYMENTS_ENABLED) useSubscriptionStore.getState().setChecked(true);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 60_000 } },
});

function useAuthBootstrap(): boolean {
  const [ready, setReady] = useState(!isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      useAuthStore.getState().setInitialized();
      useSubscriptionStore.getState().setChecked(true);
      return;
    }
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      useAuthStore.getState().setSession(data.session);
      useAuthStore.getState().setInitialized();
      setReady(true);
      if (data.session) {
        void pullSubscription().then(() => pullAll()).then(() => flushQueue());
        subscribeRealtime();
      } else {
        useSubscriptionStore.getState().setChecked(true);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      useAuthStore.getState().setSession(session);
      if (event === "SIGNED_IN") {
        useAuthStore.getState().exitGuestMode();
        void pullSubscription().then(() => pullAll()).then(() => flushQueue());
        subscribeRealtime();
      }
      if (event === "SIGNED_OUT") {
        unsubscribeRealtime();
        useAuthStore.getState().setProfile(null);
        useSubscriptionStore.getState().reset();
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return ready;
}

/** Handle OAuth / email-confirmation deep links on native. */
function useAuthDeepLinks(): void {
  const url = Linking.useURL();
  useEffect(() => {
    if (url && Platform.OS !== "web" && url.includes("access_token")) {
      void createSessionFromUrl(url).catch(() => {});
    }
    if (url && Platform.OS !== "web" && url.includes("code=")) {
      void createSessionFromUrl(url).catch(() => {});
    }
  }, [url]);
}

export default function RootLayout() {
  const resolvedTheme = useThemeController();
  useAuthBootstrap();
  useAuthDeepLinks();
  useTimerHeartbeat();
  useAppMonitor();

  useEffect(() => {
    const unsubNet = NetInfo.addEventListener((state) => {
      setOnline(state.isConnected !== false);
    });
    const unsubSettings = watchSettingsForSync();
    return () => {
      unsubNet();
      unsubSettings();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: {
                backgroundColor: resolvedTheme === "dark" ? "#0B0E1A" : "#F6F7FB",
              },
              animation: "slide_from_right",
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen
              name="goal-form"
              options={{ presentation: "modal", animation: "slide_from_bottom" }}
            />
            <Stack.Screen name="settings" />
            <Stack.Screen
              name="paywall"
              options={{ presentation: "modal", animation: "slide_from_bottom" }}
            />
            <Stack.Screen
              name="blocked"
              options={{
                presentation: "fullScreenModal",
                animation: "fade",
                gestureEnabled: false,
              }}
            />
          </Stack>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
