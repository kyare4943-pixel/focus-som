import React from "react";
import { Redirect, Stack } from "expo-router";
import { useAuthStore } from "../../src/stores/auth";

export default function AuthLayout() {
  const session = useAuthStore((s) => s.session);
  if (session) return <Redirect href="/(tabs)" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade_from_bottom",
      }}
    />
  );
}
