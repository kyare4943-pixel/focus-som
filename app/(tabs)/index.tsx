import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/ui/Screen";
import { Card } from "../../src/components/ui/Card";
import { Button } from "../../src/components/ui/Button";
import { ProgressRing } from "../../src/components/ui/ProgressRing";
import { ProgressBar } from "../../src/components/ui/ProgressBar";
import { Skeleton } from "../../src/components/ui/Skeleton";

import { useAuthStore, displayName } from "../../src/stores/auth";
import { useSessionsStore } from "../../src/stores/sessions";
import { useGoalsStore } from "../../src/stores/goals";
import { useSettingsStore } from "../../src/stores/settings";
import { computeTotals, currentWeek, goalMinutes } from "../../src/lib/stats";
import { minutesToHm } from "../../src/lib/dates";
import { pullAll, flushQueue } from "../../src/sync/engine";
import i18n from "../../src/i18n";

function dailyQuote(): string {
  const quotes = i18n.t("quotes", { returnObjects: true }) as string[];
  if (!Array.isArray(quotes) || quotes.length === 0) return "";
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  return quotes[dayOfYear % quotes.length];
}

export default function Home() {
  const { t } = useTranslation();
  const auth = useAuthStore();
  const sessions = useSessionsStore((s) => s.sessions);
  const goals = useGoalsStore((s) => s.goals);
  const dailyGoalMinutes = useSettingsStore((s) => s.dailyGoalMinutes);
  const [refreshing, setRefreshing] = useState(false);

  const totals = useMemo(() => computeTotals(sessions), [sessions]);
  const week = useMemo(() => currentWeek(sessions), [sessions]);
  const weekTotalTarget = dailyGoalMinutes * 7;

  const topGoal = useMemo(() => {
    const active = goals.filter((g) => !g.completed);
    if (active.length === 0) return null;
    return [...active].sort((a, b) => {
      const pa = goalMinutes(sessions, a.id).today / Math.max(1, a.dailyTarget);
      const pb = goalMinutes(sessions, b.id).today / Math.max(1, b.dailyTarget);
      return pa - pb;
    })[0];
  }, [goals, sessions]);

  const name = displayName(auth) ?? t("common.guest");
  const dayProgress = Math.min(1, totals.todayMinutes / Math.max(1, dailyGoalMinutes));
  const { h, m } = minutesToHm(totals.todayMinutes);
  const maxWeekDay = Math.max(60, ...week.map((d) => d.minutes));
  const loading = !auth.initialized;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await pullAll();
      await flushQueue();
    } finally {
      setRefreshing(false);
    }
  }, []);

  if (loading) {
    return (
      <Screen>
        <Skeleton height={28} width="60%" className="mb-6" />
        <Skeleton height={220} radius={24} className="mb-4" />
        <Skeleton height={120} radius={24} className="mb-4" />
        <Skeleton height={90} radius={24} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void onRefresh()}>
      {/* Header */}
      <View className="mb-6 flex-row items-center justify-between">
        <View className="flex-1">
          <Text
            className="mt-0.5 text-[24px] font-bold tracking-tight text-ink dark:text-ink-invert"
            numberOfLines={1}
          >
            {name}
          </Text>
        </View>
        <Pressable
          className="h-11 w-11 items-center justify-center rounded-2xl bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark"
          onPress={() => router.push("/settings")}
          accessibilityRole="button"
          accessibilityLabel={t("settings.title")}
        >
          <Ionicons name="settings-outline" size={20} color="#6366F1" />
        </Pressable>
      </View>

      {/* Hero: today's focus */}
      <View className="mb-4 overflow-hidden rounded-3.5xl">
        <LinearGradient
          colors={["#6366F1", "#8B5CF6", "#A855F7"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 24 }}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pe-4">
              <Text className="text-[13px] font-medium text-white/70">
                {t("home.todaysFocus")}
              </Text>
              <View className="mt-2 flex-row items-end gap-1.5">
                <Text className="text-[40px] font-bold leading-[44px] text-white">
                  {h > 0 ? `${h}${t("common.h")} ${m}${t("common.m")}` : `${m}${t("common.m")}`}
                </Text>
              </View>
              <Text className="mt-1 text-[13px] text-white/70">
                {t("home.ofDailyGoal", { minutes: dailyGoalMinutes })}
              </Text>

              <View className="mt-4 flex-row items-center gap-2 self-start rounded-full bg-white/15 px-3 py-1.5">
                <Ionicons name="flame" size={14} color="#FDE68A" />
                <Text className="text-[12px] font-semibold text-white">
                  {t("home.streakDays", { count: totals.currentStreak })}
                </Text>
              </View>
            </View>
            <ProgressRing
              size={116}
              strokeWidth={11}
              progress={dayProgress}
              trackColor="rgba(255,255,255,0.25)"
            >
              <Text className="text-[22px] font-bold text-white">
                {Math.round(dayProgress * 100)}%
              </Text>
            </ProgressRing>
          </View>

          <Button
            title={t("home.quickStart")}
            size="lg"
            variant="secondary"
            icon="play"
            className="mt-6 bg-white/95 dark:bg-white/95 border-0"
            onPress={() => router.push("/timer?autostart=1")}
          />
        </LinearGradient>
      </View>

      {/* Weekly progress */}
      <Card className="mb-4 overflow-hidden">
        <LinearGradient
          colors={["#4ADE80", "#16A34A"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-[15px] font-semibold text-ink dark:text-ink-invert">
            {t("home.weeklyProgress")}
          </Text>
          <Text className="text-[13px] text-ink-faint dark:text-ink-faintDark">
            {Math.round((totals.weekMinutes / Math.max(1, weekTotalTarget)) * 100)}%
          </Text>
        </View>
        <View className="flex-row items-end justify-between gap-2">
          {week.map((d, i) => {
            const dayLabels = t("common.weekdaysShort", { returnObjects: true }) as string[];
            const isToday = i === (new Date().getDay() + 6) % 7;
            return (
              <View key={d.date} className="flex-1 items-center gap-2">
                <View className="h-[72px] w-full justify-end">
                  <View
                    className={`w-full rounded-lg ${
                      isToday ? "bg-primary" : "bg-primary/25"
                    }`}
                    style={{
                      height: Math.max(5, (d.minutes / maxWeekDay) * 72),
                    }}
                  />
                </View>
                <Text
                  className={`text-[10px] font-medium ${
                    isToday
                      ? "text-primary"
                      : "text-ink-faint dark:text-ink-faintDark"
                  }`}
                >
                  {dayLabels[i]}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      {/* Today's goal */}
      <Card className="mb-4 overflow-hidden">
        <LinearGradient
          colors={["#FDE047", "#F59E0B"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View className="flex-row items-center justify-between">
          <Text className="text-[15px] font-semibold text-ink dark:text-ink-invert">
            {t("home.topGoal")}
          </Text>
          <Pressable
            onPress={() => router.push("/(tabs)/goals")}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-forward" size={18} color="#6366F1" />
          </Pressable>
        </View>
        {topGoal ? (
          <View className="mt-3">
            <View className="flex-row items-center gap-3">
              <View
                className="h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${topGoal.color}22` }}
              >
                <Ionicons
                  name={topGoal.icon as keyof typeof Ionicons.glyphMap}
                  size={20}
                  color={topGoal.color}
                />
              </View>
              <View className="flex-1">
                <Text
                  className="text-[15px] font-medium text-ink dark:text-ink-invert"
                  numberOfLines={1}
                >
                  {topGoal.title}
                </Text>
                <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
                  {goalMinutes(sessions, topGoal.id).today}/{topGoal.dailyTarget}{" "}
                  {t("common.min")} · {t("goals.progressToday")}
                </Text>
              </View>
            </View>
            <ProgressBar
              className="mt-3"
              color={topGoal.color}
              progress={
                goalMinutes(sessions, topGoal.id).today /
                Math.max(1, topGoal.dailyTarget)
              }
            />
          </View>
        ) : (
          <Pressable
            className="mt-3 flex-row items-center gap-2"
            onPress={() => router.push("/goal-form")}
            accessibilityRole="button"
          >
            <Ionicons name="add-circle" size={20} color="#6366F1" />
            <Text className="text-[14px] text-primary">{t("home.noGoalYet")}</Text>
          </Pressable>
        )}
      </Card>

      {/* Quick stats row */}
      <View className="mb-4 flex-row gap-3">
        <Card className="flex-1 items-start p-4">
          <View className="mb-2 h-9 w-9 items-center justify-center rounded-xl bg-success/15">
            <Ionicons name="time" size={18} color="#10B981" />
          </View>
          <Text className="text-[20px] font-bold text-ink dark:text-ink-invert">
            {minutesToHm(totals.weekMinutes).h}
            {t("common.h")} {minutesToHm(totals.weekMinutes).m}
            {t("common.m")}
          </Text>
          <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
            {t("common.thisWeek")}
          </Text>
        </Card>
        <Card className="flex-1 items-start p-4">
          <View className="mb-2 h-9 w-9 items-center justify-center rounded-xl bg-warning/15">
            <Ionicons name="albums" size={18} color="#F59E0B" />
          </View>
          <Text className="text-[20px] font-bold text-ink dark:text-ink-invert">
            {totals.totalSessions}
          </Text>
          <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
            {t("home.statSessions")}
          </Text>
        </Card>
      </View>

      {/* Quote */}
      <Card>
        <View className="flex-row items-start gap-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-accent/15">
            <Ionicons name="sparkles" size={18} color="#8B5CF6" />
          </View>
          <View className="flex-1">
            <Text className="mb-1 text-[12px] font-medium uppercase tracking-wide text-ink-faint dark:text-ink-faintDark">
              {t("home.quoteTitle")}
            </Text>
            <Text className="text-[15px] leading-6 text-ink-soft dark:text-ink-softDark">
              “{dailyQuote()}”
            </Text>
          </View>
        </View>
      </Card>
    </Screen>
  );
}
