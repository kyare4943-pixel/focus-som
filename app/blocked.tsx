import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProgressRing } from "../src/components/ui/ProgressRing";
import { remainingNow, useTimerStore } from "../src/stores/timer";
import { useGoalsStore } from "../src/stores/goals";
import { labelForPackage } from "../src/lib/installedApps";
import { hapticTap } from "../src/lib/haptics";

function formatMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function BlockedScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ app?: string }>();
  const timer = useTimerStore();
  const goals = useGoalsStore((s) => s.goals);
  const [, forceTick] = useState(0);

  const locked = timer.status === "running" && timer.phase === "focus";
  const remaining = remainingNow(timer);
  const progress = timer.phaseTotalMs > 0 ? 1 - remaining / timer.phaseTotalMs : 0;

  const goal = useMemo(
    () => goals.find((g) => g.id === timer.activeGoalId) ?? null,
    [goals, timer.activeGoalId],
  );
  const blockedApp = params.app ? labelForPackage(params.app) : null;

  // Live countdown
  useEffect(() => {
    const interval = setInterval(() => forceTick((n) => n + 1), 500);
    return () => clearInterval(interval);
  }, []);

  // The moment the focus session ends, this screen has no reason to exist.
  // (hasHydrated guard: on web the persisted store hydrates a beat after
  // first render — don't redirect off the pre-hydration default state.)
  const hydrated = useTimerStore.persist?.hasHydrated?.() ?? true;
  useEffect(() => {
    if (hydrated && !locked) {
      router.replace("/(tabs)/timer");
    }
  });

  const continueFocus = () => {
    hapticTap();
    router.replace("/(tabs)/timer");
  };

  return (
    <LinearGradient
      colors={["#1E1B4B", "#312E81", "#4C1D95"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 28,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + 16,
      }}
    >
      {/* Lock badge */}
      <View className="items-center">
        <View
          className="h-20 w-20 items-center justify-center rounded-full"
          style={{ backgroundColor: "rgba(255,255,255,0.14)" }}
        >
          <Ionicons name="lock-closed" size={36} color="#FFFFFF" />
        </View>

        <Text className="mt-6 text-center text-[26px] font-bold text-white">
          Focus Mode is active
        </Text>
        <Text
          className="mt-2 max-w-[300px] text-center text-[15px] leading-6"
          style={{ color: "rgba(255,255,255,0.75)" }}
        >
          This app is blocked until your focus session ends.
        </Text>

        {/* Which app got blocked */}
        {blockedApp ? (
          <View
            className="mt-4 flex-row items-center gap-2 rounded-full px-4 py-2"
            style={{ backgroundColor: "rgba(255,255,255,0.14)" }}
          >
            <Text style={{ fontSize: 15 }}>{blockedApp.emoji}</Text>
            <Text className="text-[13px] font-semibold text-white">
              {blockedApp.name}
            </Text>
            <Ionicons name="ban" size={13} color="#FCA5A5" />
          </View>
        ) : null}
      </View>

      {/* Remaining time ring */}
      <View className="my-10">
        <ProgressRing
          size={220}
          strokeWidth={14}
          progress={progress}
          color="#FFFFFF"
          trackColor="rgba(255,255,255,0.18)"
          duration={450}
        >
          <Text
            className="font-extralight text-white"
            style={{ fontSize: 48, lineHeight: 54, fontVariant: ["tabular-nums"] }}
          >
            {formatMs(remaining)}
          </Text>
          <Text className="mt-1 text-[12px]" style={{ color: "rgba(255,255,255,0.7)" }}>
            remaining
          </Text>
        </ProgressRing>
      </View>

      {/* Current goal */}
      <View
        className="flex-row items-center gap-2.5 rounded-2xl px-5 py-3"
        style={{ backgroundColor: "rgba(255,255,255,0.10)" }}
      >
        {goal ? (
          <>
            <Ionicons
              name={goal.icon as keyof typeof Ionicons.glyphMap}
              size={18}
              color={goal.color}
            />
            <View>
              <Text className="text-[11px] uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.6)" }}>
                Current goal
              </Text>
              <Text className="text-[15px] font-semibold text-white" numberOfLines={1}>
                {goal.title}
              </Text>
            </View>
          </>
        ) : (
          <>
            <Ionicons name="flag" size={18} color="rgba(255,255,255,0.7)" />
            <Text className="text-[14px] font-medium" style={{ color: "rgba(255,255,255,0.8)" }}>
              Stay with it — deep work in progress
            </Text>
          </>
        )}
      </View>

      {/* Continue Focus */}
      <View className="mt-10 w-full max-w-[320px]">
        <Pressable
          className="items-center rounded-full bg-white py-4"
          onPress={continueFocus}
          accessibilityRole="button"
          accessibilityLabel="Continue Focus"
          style={{
            shadowColor: "#000",
            shadowOpacity: 0.3,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 8 },
            elevation: 8,
          }}
        >
          <Text className="text-[16px] font-bold" style={{ color: "#312E81" }}>
            Continue Focus
          </Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}
