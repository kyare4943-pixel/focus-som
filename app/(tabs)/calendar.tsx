import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/ui/Screen";
import { Card } from "../../src/components/ui/Card";
import { EmptyState } from "../../src/components/ui/EmptyState";

import { useSessionsStore } from "../../src/stores/sessions";
import { useGoalsStore } from "../../src/stores/goals";
import { minutesByDay } from "../../src/lib/stats";
import {
  dayKey,
  isSameMonth,
  monthGrid,
  todayKey,
  weekDays,
} from "../../src/lib/dates";
import { hapticSelect } from "../../src/lib/haptics";

function intensityColor(minutes: number): string | null {
  if (minutes <= 0) return null;
  if (minutes < 30) return "#C7D2FE";
  if (minutes < 60) return "#A5B4FC";
  if (minutes < 120) return "#818CF8";
  return "#6366F1";
}

export default function CalendarScreen() {
  const { t } = useTranslation();
  const sessions = useSessionsStore((s) => s.sessions);
  const goals = useGoalsStore((s) => s.goals);

  const [monthCursor, setMonthCursor] = useState(() => new Date());
  const [selectedKey, setSelectedKey] = useState(() => todayKey());

  const byDay = useMemo(() => minutesByDay(sessions), [sessions]);
  const grid = useMemo(() => monthGrid(monthCursor), [monthCursor]);
  const week = useMemo(() => weekDays(), []);
  const months = t("common.months", { returnObjects: true }) as string[];
  const weekdays = t("common.weekdaysShort", { returnObjects: true }) as string[];

  const daySessions = useMemo(
    () =>
      sessions
        .filter((s) => s.kind === "focus" && dayKey(s.startedAt) === selectedKey)
        .sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
    [sessions, selectedKey],
  );

  const dayGoals = useMemo(() => {
    const ids = new Set(daySessions.map((s) => s.goalId).filter(Boolean));
    return goals.filter((g) => ids.has(g.id));
  }, [daySessions, goals]);

  const changeMonth = (delta: number) => {
    hapticSelect();
    setMonthCursor(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1),
    );
  };

  const selectedStat = byDay.get(selectedKey);

  return (
    <Screen>
      <Text className="mb-5 text-[24px] font-bold tracking-tight text-ink dark:text-ink-invert">
        {t("calendar.title")}
      </Text>

      {/* Week planner strip */}
      <Card className="mb-4 p-4">
        <Text className="mb-3 text-[13px] font-medium text-ink-faint dark:text-ink-faintDark">
          {t("calendar.weekPlanner")}
        </Text>
        <View className="flex-row justify-between gap-1">
          {week.map((d, i) => {
            const key = dayKey(d);
            const minutes = byDay.get(key)?.minutes ?? 0;
            const selected = key === selectedKey;
            const today = key === todayKey();
            return (
              <Pressable
                key={key}
                className={`flex-1 items-center rounded-2xl py-2.5 ${
                  selected ? "bg-primary" : today ? "bg-primary-50 dark:bg-primary/15" : ""
                }`}
                onPress={() => {
                  hapticSelect();
                  setSelectedKey(key);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text
                  className={`text-[10px] font-medium ${
                    selected ? "text-white/80" : "text-ink-faint dark:text-ink-faintDark"
                  }`}
                >
                  {weekdays[i]}
                </Text>
                <Text
                  className={`mt-0.5 text-[15px] font-bold ${
                    selected ? "text-white" : "text-ink dark:text-ink-invert"
                  }`}
                >
                  {d.getDate()}
                </Text>
                <View
                  className="mt-1 h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: selected
                      ? "rgba(255,255,255,0.9)"
                      : intensityColor(minutes) ?? "transparent",
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Month grid */}
      <Card className="mb-4">
        <View className="mb-4 flex-row items-center justify-between">
          <Pressable
            className="h-9 w-9 items-center justify-center rounded-xl bg-line-light/60 dark:bg-line-dark/60"
            onPress={() => changeMonth(-1)}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={18} color="#6366F1" />
          </Pressable>
          <Text className="text-[15px] font-semibold text-ink dark:text-ink-invert">
            {months[monthCursor.getMonth()]} {monthCursor.getFullYear()}
          </Text>
          <Pressable
            className="h-9 w-9 items-center justify-center rounded-xl bg-line-light/60 dark:bg-line-dark/60"
            onPress={() => changeMonth(1)}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-forward" size={18} color="#6366F1" />
          </Pressable>
        </View>

        <View className="mb-2 flex-row">
          {weekdays.map((d) => (
            <Text
              key={d}
              className="flex-1 text-center text-[10px] font-semibold uppercase text-ink-faint dark:text-ink-faintDark"
            >
              {d}
            </Text>
          ))}
        </View>

        <View className="flex-row flex-wrap">
          {grid.map((d) => {
            const key = dayKey(d);
            const inMonth = isSameMonth(d, monthCursor);
            const minutes = byDay.get(key)?.minutes ?? 0;
            const selected = key === selectedKey;
            const today = key === todayKey();
            const dot = intensityColor(minutes);
            return (
              <Pressable
                key={key}
                style={{ width: `${100 / 7}%` }}
                className="items-center py-1.5"
                onPress={() => {
                  hapticSelect();
                  setSelectedKey(key);
                }}
                accessibilityRole="button"
                accessibilityLabel={key}
                accessibilityState={{ selected }}
              >
                <View
                  className={`h-9 w-9 items-center justify-center rounded-xl ${
                    selected
                      ? "bg-primary"
                      : today
                        ? "bg-primary-50 dark:bg-primary/15"
                        : ""
                  }`}
                >
                  <Text
                    className={`text-[13px] ${
                      selected
                        ? "font-bold text-white"
                        : inMonth
                          ? "font-medium text-ink dark:text-ink-invert"
                          : "text-ink-faint/50 dark:text-ink-faintDark/50"
                    }`}
                  >
                    {d.getDate()}
                  </Text>
                  <View
                    className="absolute bottom-1 h-1 w-1 rounded-full"
                    style={{
                      backgroundColor: selected
                        ? "rgba(255,255,255,0.9)"
                        : dot ?? "transparent",
                    }}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Day schedule */}
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-[15px] font-semibold text-ink dark:text-ink-invert">
          {t("calendar.daySchedule")} · {selectedKey}
        </Text>
        {selectedStat ? (
          <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
            {t("calendar.sessions", { count: selectedStat.sessions })} ·{" "}
            {t("calendar.minutesFocused", { count: selectedStat.minutes })}
          </Text>
        ) : null}
      </View>

      {daySessions.length === 0 ? (
        <EmptyState
          icon="calendar-clear-outline"
          title={t("calendar.noSessions")}
          body={t("stats.emptyBody")}
        />
      ) : (
        <Card className="mb-4 p-2">
          {daySessions.map((s, i) => {
            const goal = goals.find((g) => g.id === s.goalId) ?? null;
            const startTime = new Date(s.startedAt);
            const timeLabel = `${String(startTime.getHours()).padStart(2, "0")}:${String(
              startTime.getMinutes(),
            ).padStart(2, "0")}`;
            return (
              <View
                key={s.id}
                className={`flex-row items-center gap-3 p-3 ${
                  i === daySessions.length - 1
                    ? ""
                    : "border-b border-line-light dark:border-line-dark"
                }`}
              >
                <Text className="w-12 text-[12px] font-semibold text-ink-faint dark:text-ink-faintDark">
                  {timeLabel}
                </Text>
                <View
                  className="h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${goal?.color ?? "#6366F1"}1F` }}
                >
                  <Ionicons
                    name={(goal?.icon as keyof typeof Ionicons.glyphMap) ?? "timer"}
                    size={16}
                    color={goal?.color ?? "#6366F1"}
                  />
                </View>
                <View className="flex-1">
                  <Text
                    className="text-[14px] font-medium text-ink dark:text-ink-invert"
                    numberOfLines={1}
                  >
                    {goal?.title ?? t(`timer.${s.mode}`)}
                  </Text>
                  <Text className="text-[11px] text-ink-faint dark:text-ink-faintDark">
                    {t(`timer.${s.mode}`)}
                  </Text>
                </View>
                <Text className="text-[13px] font-bold text-primary">
                  {s.duration}
                  {t("common.m")}
                </Text>
              </View>
            );
          })}
        </Card>
      )}

      {/* Goals touched */}
      {dayGoals.length > 0 ? (
        <>
          <Text className="mb-2 text-[15px] font-semibold text-ink dark:text-ink-invert">
            {t("calendar.goalHistory")}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {dayGoals.map((g) => (
              <View
                key={g.id}
                className="flex-row items-center gap-1.5 rounded-full border border-line-light bg-card-light px-3 py-1.5 dark:border-line-dark dark:bg-card-dark"
              >
                <Ionicons
                  name={g.icon as keyof typeof Ionicons.glyphMap}
                  size={13}
                  color={g.color}
                />
                <Text className="text-[12px] font-medium text-ink-soft dark:text-ink-softDark">
                  {g.title}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}
