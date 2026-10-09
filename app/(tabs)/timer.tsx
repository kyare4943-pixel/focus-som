import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "../../src/components/ui/SegmentedControl";
import { ProgressRing } from "../../src/components/ui/ProgressRing";
import { Stepper } from "../../src/components/ui/Stepper";
import { ListRow } from "../../src/components/ui/ListRow";
import { Card } from "../../src/components/ui/Card";
import { AppPickerSheet } from "../../src/components/timer/AppPickerSheet";

import { remainingNow, useTimerStore } from "../../src/stores/timer";
import { useSettingsStore } from "../../src/stores/settings";
import { useGoalsStore } from "../../src/stores/goals";
import { useIsPro } from "../../src/stores/subscription";
import { PAYMENTS_ENABLED } from "../../src/config/features";
import { hapticTap, hapticWarning } from "../../src/lib/haptics";
import { labelForPackage } from "../../src/lib/installedApps";
import {
  hasOverlayPermission,
  hasUsagePermission,
  isAppBlockingAvailable,
  requestOverlayPermission,
  requestUsagePermission,
} from "../../modules/app-blocker";
import {
  cancelScheduled,
  ensureNotificationPermissions,
  schedulePhaseEnd,
} from "../../src/lib/notifications";
import type { TimerMode, TimerPhase } from "../../src/types/models";

function formatMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

const PHASE_COLORS: Record<TimerPhase, [string, string]> = {
  focus: ["#6366F1", "#A855F7"],
  shortBreak: ["#10B981", "#34D399"],
  longBreak: ["#0EA5E9", "#38BDF8"],
};

export default function TimerScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ autostart?: string }>();
  const timer = useTimerStore();
  const modes = useSettingsStore((s) => s.modes);
  const autoStartBreak = useSettingsStore((s) => s.autoStartBreak);
  const autoStartNext = useSettingsStore((s) => s.autoStartNext);
  const setAutoStartBreak = useSettingsStore((s) => s.setAutoStartBreak);
  const setAutoStartNext = useSettingsStore((s) => s.setAutoStartNext);
  const setModeConfig = useSettingsStore((s) => s.setModeConfig);
  const goals = useGoalsStore((s) => s.goals);

  const [, forceTick] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [showAppPicker, setShowAppPicker] = useState(false);
  const [usageGranted, setUsageGranted] = useState(true);
  const [overlayGranted, setOverlayGranted] = useState(true);
  const autostarted = useRef(false);

  const isPro = useIsPro();
  const blockingLocked = PAYMENTS_ENABLED && !isPro;

  // Track the two Android permissions hard blocking needs (Usage Access +
  // Display over other apps). Re-check whenever the app returns from the
  // system settings screen.
  useEffect(() => {
    if (!isAppBlockingAvailable) return;
    const check = () => {
      setUsageGranted(hasUsagePermission());
      setOverlayGranted(hasOverlayPermission());
    };
    check();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    return () => sub.remove();
  }, []);

  const config = modes[timer.mode];
  const running = timer.status === "running";
  const idle = timer.status === "idle";
  const remaining = remainingNow(timer);
  const progress = timer.phaseTotalMs > 0 ? 1 - remaining / timer.phaseTotalMs : 0;

  // True when the user is in an active, unpaused focus phase — session is locked.
  const sessionLocked = timer.phase === "focus" && timer.status === "running";

  const openBlocklist = () => {
    if (sessionLocked) {
      hapticWarning();
      return;
    }
    hapticTap();
    if (blockingLocked) {
      router.push("/paywall");
      return;
    }
    setShowAppPicker(true);
  };

  // Display refresh only — phase completion is handled by the app-wide
  // heartbeat in the root layout (src/hooks/useTimerHeartbeat.ts).
  useEffect(() => {
    const interval = setInterval(() => forceTick((n) => n + 1), 500);
    return () => clearInterval(interval);
  }, []);

  const start = useCallback(() => {
    void ensureNotificationPermissions();
    timer.start();
    const state = useTimerStore.getState();
    if (state.endsAt) {
      void schedulePhaseEnd(
        state.phase === "focus" ? "focus" : "break",
        (state.endsAt - Date.now()) / 1000,
      ).then((id) => state.setNotificationId(id));
    }
  }, [timer]);

  // Quick Start from Home
  useEffect(() => {
    if (params.autostart === "1" && !autostarted.current && idle) {
      autostarted.current = true;
      start();
    }
  }, [params.autostart, idle, start]);

  const pause = () => {
    timer.pause();
    void cancelScheduled(useTimerStore.getState().notificationId);
    timer.setNotificationId(null);
  };

  const resume = () => {
    timer.resume();
    const state = useTimerStore.getState();
    if (state.endsAt) {
      void schedulePhaseEnd(
        state.phase === "focus" ? "focus" : "break",
        (state.endsAt - Date.now()) / 1000,
      ).then((id) => state.setNotificationId(id));
    }
  };

  const restart = () => {
    if (sessionLocked) {
      hapticWarning();
      return;
    }
    void cancelScheduled(useTimerStore.getState().notificationId);
    timer.setNotificationId(null);
    timer.restart();
  };

  const skipBreak = () => {
    void cancelScheduled(useTimerStore.getState().notificationId);
    timer.setNotificationId(null);
    timer.skipBreak();
  };

  const phaseLabel =
    timer.phase === "focus"
      ? t("timer.focus")
      : timer.phase === "shortBreak"
        ? t("timer.shortBreak")
        : t("timer.longBreak");

  const activeGoal = useMemo(
    () => goals.find((g) => g.id === timer.activeGoalId) ?? null,
    [goals, timer.activeGoalId],
  );
  const selectableGoals = useMemo(() => goals.filter((g) => !g.completed), [goals]);

  const colors = PHASE_COLORS[timer.phase];

  // Blocked apps to show as chips
  const blockedAppInfos = useMemo(
    () => timer.blockedApps.map((id) => ({ id, ...labelForPackage(id) })),
    [timer.blockedApps],
  );

  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: 110 + insets.bottom,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Mode picker — locked when not idle */}
        <Animated.View entering={FadeInDown.duration(400)}>
          <SegmentedControl<TimerMode>
            segments={[
              { value: "pomodoro", label: t("timer.pomodoro") },
              { value: "deepwork", label: t("timer.deepwork") },
              { value: "custom", label: t("timer.custom") },
            ]}
            value={timer.mode}
            onChange={(mode) => timer.setMode(mode)}
            className={idle ? "" : "opacity-40"}
          />
        </Animated.View>

        {/* Ring */}
        <View className="items-center py-10">
          <View
            className="mb-5 flex-row items-center gap-2 rounded-full px-4 py-1.5"
            style={{ backgroundColor: `${colors[0]}1A` }}
          >
            {sessionLocked && (
              <Ionicons name="lock-closed" size={12} color={colors[0]} />
            )}
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[0] }} />
            <Text className="text-[13px] font-semibold" style={{ color: colors[0] }}>
              {phaseLabel}
              {sessionLocked ? " · Locked" : ""}
            </Text>
          </View>

          <ProgressRing size={280} strokeWidth={16} progress={progress} duration={450}>
            <Text
              className="font-extralight text-ink dark:text-ink-invert"
              style={{ fontSize: 64, lineHeight: 72, fontVariant: ["tabular-nums"] }}
              accessibilityLabel={`${phaseLabel} ${formatMs(remaining)}`}
            >
              {formatMs(remaining)}
            </Text>
            <Text className="mt-1 text-[13px] text-ink-faint dark:text-ink-faintDark">
              {t("timer.sessionOf", {
                current: Math.min(timer.cycleCount + 1, config.sessionsBeforeLongBreak),
                total: config.sessionsBeforeLongBreak,
              })}
            </Text>
          </ProgressRing>

          {/* Controls */}
          <View className="mt-10 flex-row items-center gap-5">
            {/* Left button: restart (locked during active focus) */}
            {sessionLocked ? (
              <Pressable
                className="h-14 w-14 items-center justify-center rounded-full bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark opacity-40"
                onPress={() => hapticWarning()}
                accessibilityRole="button"
                accessibilityLabel="Session locked — cannot cancel"
                accessibilityState={{ disabled: true }}
              >
                <Ionicons name="lock-closed" size={20} color="#94A3B8" />
              </Pressable>
            ) : (
              <Pressable
                className="h-14 w-14 items-center justify-center rounded-full bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark"
                onPress={() => {
                  hapticTap();
                  restart();
                }}
                accessibilityRole="button"
                accessibilityLabel={t("timer.restart")}
              >
                <Ionicons name="refresh" size={22} color="#94A3B8" />
              </Pressable>
            )}

            {/* Main play/pause — pause is disabled while a focus session is
                running: the session is locked until the timer reaches 0:00. */}
            <Pressable
              className="h-20 w-20 items-center justify-center rounded-full"
              style={{
                backgroundColor: colors[0],
                shadowColor: colors[0],
                shadowOpacity: 0.4,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 8 },
                elevation: 8,
                opacity: sessionLocked ? 0.85 : 1,
              }}
              onPress={() => {
                if (sessionLocked) {
                  // Locked: no pause, no stop, no cancel until 0:00.
                  hapticWarning();
                  return;
                }
                hapticTap();
                if (running) pause();
                else if (timer.status === "paused") resume();
                else start();
              }}
              accessibilityRole="button"
              accessibilityState={{ disabled: sessionLocked }}
              accessibilityLabel={
                sessionLocked
                  ? "Focus session locked until timer ends"
                  : running
                    ? t("timer.pause")
                    : idle
                      ? t("timer.start")
                      : t("timer.resume")
              }
            >
              <Ionicons
                name={sessionLocked ? "lock-closed" : running ? "pause" : "play"}
                size={sessionLocked ? 30 : 34}
                color="#FFFFFF"
                style={{ marginStart: running || sessionLocked ? 0 : 4 }}
              />
            </Pressable>

            {/* Right button: skip break (break phases) or settings (focus idle) or lock (focus running) */}
            {timer.phase !== "focus" ? (
              <Pressable
                className="h-14 w-14 items-center justify-center rounded-full bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark"
                onPress={() => {
                  hapticTap();
                  skipBreak();
                }}
                accessibilityRole="button"
                accessibilityLabel={t("timer.skipBreak")}
              >
                <Ionicons name="play-skip-forward" size={20} color="#94A3B8" />
              </Pressable>
            ) : sessionLocked ? (
              /* During active focus — right slot also locked */
              <View className="h-14 w-14 items-center justify-center rounded-full bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark opacity-40">
                <Ionicons name="shield-checkmark" size={20} color="#6366F1" />
              </View>
            ) : (
              <Pressable
                className="h-14 w-14 items-center justify-center rounded-full bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark"
                onPress={() => {
                  hapticTap();
                  setShowSettings((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityLabel={t("timer.durations")}
              >
                <Ionicons
                  name="options"
                  size={20}
                  color={showSettings ? "#6366F1" : "#94A3B8"}
                />
              </Pressable>
            )}
          </View>

          {/* Session lock notice */}
          {sessionLocked && (
            <Animated.View entering={FadeIn.duration(300)} className="mt-5">
              <View
                className="flex-row items-center gap-2 rounded-full px-4 py-2"
                style={{ backgroundColor: `${colors[0]}18` }}
              >
                <Ionicons name="shield-checkmark-outline" size={14} color={colors[0]} />
                <Text className="text-[12px] font-medium" style={{ color: colors[0] }}>
                  Session runs to zero — stay focused!
                </Text>
              </View>
            </Animated.View>
          )}
        </View>

        {/* ── App Selection ── */}
        {
          <Animated.View entering={FadeIn.duration(400)} className="mb-4">
            {/* Choose Blocked Apps button (blocklist is frozen while locked) */}
            <Pressable
              className={`flex-row items-center justify-between rounded-2xl border border-line-light dark:border-line-dark bg-card-light dark:bg-card-dark p-4 ${
                sessionLocked ? "opacity-50" : ""
              }`}
              onPress={openBlocklist}
              accessibilityRole="button"
              accessibilityLabel="Choose blocked apps"
              accessibilityState={{ disabled: sessionLocked }}
            >
              <View className="flex-row items-center gap-3">
                <View
                  className="h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: "#EF44441A" }}
                >
                  <Ionicons name="hand-left" size={18} color="#EF4444" />
                </View>
                <View>
                  <View className="flex-row items-center gap-1.5">
                    <Text className="text-[14px] font-semibold text-ink dark:text-ink-invert">
                      {timer.blockedApps.length === 0
                        ? "Choose Blocked Apps"
                        : `${timer.blockedApps.length} app${timer.blockedApps.length !== 1 ? "s" : ""} blocked`}
                    </Text>
                    {blockingLocked && (
                      <View className="flex-row items-center gap-0.5 rounded-full bg-primary/15 px-1.5 py-0.5">
                        <Ionicons name="star" size={9} color="#6366F1" />
                        <Text className="text-[9px] font-bold uppercase text-primary">
                          {t("paywall.premium")}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
                    {sessionLocked
                      ? "Locked until the timer ends"
                      : blockingLocked
                        ? t("paywall.unlockToBlock")
                        : timer.blockedApps.length === 0
                          ? "Tap to pick distracting apps to block"
                          : "Tap to change your blocklist"}
                  </Text>
                </View>
              </View>
              <Ionicons
                name={sessionLocked ? "lock-closed" : blockingLocked ? "star" : "chevron-forward"}
                size={16}
                color={blockingLocked ? "#6366F1" : "#94A3B8"}
              />
            </Pressable>

            {/* Usage Access permission card — required for hard blocking */}
            {isAppBlockingAvailable && timer.blockedApps.length > 0 && !usageGranted && (
              <Pressable
                className="mt-3 flex-row items-center gap-3 rounded-2xl p-4"
                style={{ backgroundColor: "#F59E0B1A" }}
                onPress={() => {
                  hapticTap();
                  requestUsagePermission();
                }}
                accessibilityRole="button"
                accessibilityLabel="Grant Usage Access"
              >
                <Ionicons name="warning" size={20} color="#F59E0B" />
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold text-ink dark:text-ink-invert">
                    Enable Usage Access to enforce blocking
                  </Text>
                  <Text className="text-[12px] leading-4 text-ink-faint dark:text-ink-faintDark">
                    Tap here, find Focus Som in the list and allow it — otherwise
                    blocked apps can't be closed automatically.
                  </Text>
                </View>
                <Ionicons name="open-outline" size={16} color="#F59E0B" />
              </Pressable>
            )}

            {/* Overlay permission card — lets the blocking screen cover the
                blocked app itself */}
            {isAppBlockingAvailable && timer.blockedApps.length > 0 && !overlayGranted && (
              <Pressable
                className="mt-3 flex-row items-center gap-3 rounded-2xl p-4"
                style={{ backgroundColor: "#8B5CF61A" }}
                onPress={() => {
                  hapticTap();
                  requestOverlayPermission();
                }}
                accessibilityRole="button"
                accessibilityLabel="Allow display over other apps"
              >
                <Ionicons name="albums" size={20} color="#8B5CF6" />
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold text-ink dark:text-ink-invert">
                    Allow "Display over other apps"
                  </Text>
                  <Text className="text-[12px] leading-4 text-ink-faint dark:text-ink-faintDark">
                    Shows the Focus Mode screen directly over TikTok and other
                    blocked apps the moment they open.
                  </Text>
                </View>
                <Ionicons name="open-outline" size={16} color="#8B5CF6" />
              </Pressable>
            )}

            {/* Blocked apps chip strip */}
            {blockedAppInfos.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mt-3 -mx-5"
                contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
              >
                {blockedAppInfos.map((app) => (
                  <View
                    key={app.id}
                    className="flex-row items-center gap-1.5 rounded-full border px-3 py-1.5"
                    style={{ borderColor: "#EF444455", backgroundColor: "#EF44440D" }}
                  >
                    <Text style={{ fontSize: 14 }}>{app.emoji}</Text>
                    <Text className="text-[12px] font-medium text-ink-soft dark:text-ink-softDark">
                      {app.name}
                    </Text>
                    <Ionicons name="ban" size={11} color="#EF4444" />
                  </View>
                ))}
              </ScrollView>
            )}
          </Animated.View>
        }

        {/* Goal link */}
        {selectableGoals.length > 0 ? (
          <Animated.View entering={FadeIn}>
            <Text className="mb-2 text-[13px] font-medium text-ink-faint dark:text-ink-faintDark">
              {t("timer.linkGoal")}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5"
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              <Pressable
                className={`flex-row items-center gap-1.5 rounded-full border px-4 py-2 ${
                  !activeGoal
                    ? "border-primary bg-primary-50 dark:bg-primary/15"
                    : "border-line-light dark:border-line-dark bg-card-light dark:bg-card-dark"
                }`}
                onPress={() => timer.setActiveGoal(null)}
              >
                <Text
                  className={`text-[13px] font-medium ${
                    !activeGoal ? "text-primary" : "text-ink-faint dark:text-ink-faintDark"
                  }`}
                >
                  {t("timer.noGoal")}
                </Text>
              </Pressable>
              {selectableGoals.map((goal) => {
                const active = timer.activeGoalId === goal.id;
                return (
                  <Pressable
                    key={goal.id}
                    className={`flex-row items-center gap-1.5 rounded-full border px-4 py-2 ${
                      active
                        ? "border-primary bg-primary-50 dark:bg-primary/15"
                        : "border-line-light dark:border-line-dark bg-card-light dark:bg-card-dark"
                    }`}
                    onPress={() => timer.setActiveGoal(active ? null : goal.id)}
                  >
                    <Ionicons
                      name={goal.icon as keyof typeof Ionicons.glyphMap}
                      size={14}
                      color={goal.color}
                    />
                    <Text
                      className={`text-[13px] font-medium ${
                        active ? "text-primary" : "text-ink-soft dark:text-ink-softDark"
                      }`}
                      numberOfLines={1}
                    >
                      {goal.title}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        ) : null}

        {/* Duration settings */}
        {showSettings && idle ? (
          <Animated.View entering={FadeInDown.duration(300)} className="mt-6">
            <Card>
              <Text className="mb-1 text-[15px] font-semibold text-ink dark:text-ink-invert">
                {t("timer.durations")} — {t(`timer.${timer.mode}`)}
              </Text>
              <Stepper
                label={t("timer.focusDuration")}
                value={config.focus}
                min={1}
                max={480}
                step={5}
                onChange={(v) => {
                  setModeConfig(timer.mode, { focus: v });
                  if (idle) timer.restart();
                }}
              />
              <Stepper
                label={t("timer.shortBreakDuration")}
                value={config.shortBreak}
                min={1}
                max={120}
                step={1}
                onChange={(v) => setModeConfig(timer.mode, { shortBreak: v })}
              />
              <Stepper
                label={t("timer.longBreakDuration")}
                value={config.longBreak}
                min={1}
                max={180}
                step={5}
                onChange={(v) => setModeConfig(timer.mode, { longBreak: v })}
              />
              <Stepper
                label={t("timer.sessionsBeforeLongBreak")}
                value={config.sessionsBeforeLongBreak}
                min={1}
                max={12}
                step={1}
                onChange={(v) =>
                  setModeConfig(timer.mode, { sessionsBeforeLongBreak: v })
                }
              />
              <ListRow
                icon="cafe"
                iconColor="#10B981"
                title={t("timer.autoStartBreak")}
                switchValue={autoStartBreak}
                onSwitchChange={setAutoStartBreak}
              />
              <ListRow
                icon="repeat"
                iconColor="#0EA5E9"
                title={t("timer.autoStartNext")}
                switchValue={autoStartNext}
                onSwitchChange={setAutoStartNext}
                last
              />
            </Card>
          </Animated.View>
        ) : null}
      </ScrollView>

      {/* App Picker Sheet */}
      <AppPickerSheet
        visible={showAppPicker}
        selected={timer.blockedApps}
        onDone={(apps) => {
          timer.setBlockedApps(apps);
          setShowAppPicker(false);
        }}
        onDismiss={() => setShowAppPicker(false)}
      />
    </View>
  );
}
