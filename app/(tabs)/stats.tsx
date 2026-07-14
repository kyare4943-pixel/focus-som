import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/ui/Screen";
import { Card } from "../../src/components/ui/Card";
import { SegmentedControl } from "../../src/components/ui/SegmentedControl";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { BarChart } from "../../src/components/charts/BarChart";

import { useSessionsStore } from "../../src/stores/sessions";
import { useGoalsStore } from "../../src/stores/goals";
import {
  computeTotals,
  goalsCompletionRate,
  lastNDays,
  minutesByDay,
  weekTrend,
} from "../../src/lib/stats";
import { addDays, dayKey, minutesToHm, subDays, weekStart } from "../../src/lib/dates";
import i18n from "../../src/i18n";

type Range = "daily" | "weekly" | "monthly";

function StatTile({
  icon,
  color,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  value: string;
  label: string;
}) {
  return (
    <Card className="flex-1 p-4">
      <View
        className="mb-2 h-9 w-9 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}1F` }}
      >
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text className="text-[20px] font-bold text-ink dark:text-ink-invert" numberOfLines={1}>
        {value}
      </Text>
      <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark" numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

export default function Stats() {
  const { t } = useTranslation();
  const sessions = useSessionsStore((s) => s.sessions);
  const goals = useGoalsStore((s) => s.goals);
  const [range, setRange] = useState<Range>("daily");

  const totals = useMemo(() => computeTotals(sessions), [sessions]);
  const trend = useMemo(() => weekTrend(sessions), [sessions]);

  const chart = useMemo(() => {
    const byDay = minutesByDay(sessions);
    if (range === "daily") {
      const days = lastNDays(sessions, 7);
      const weekdays = t("common.weekdaysShort", { returnObjects: true }) as string[];
      return {
        data: days.map((d) => ({
          label: weekdays[(new Date(d.date + "T12:00:00").getDay() + 6) % 7],
          value: d.minutes,
        })),
        active: 6,
        rangeMinutes: days.reduce((sum, d) => sum + d.minutes, 0),
      };
    }
    if (range === "weekly") {
      const data: { label: string; value: number }[] = [];
      let total = 0;
      for (let w = 3; w >= 0; w--) {
        const start = subDays(weekStart(), w * 7);
        let sum = 0;
        for (let i = 0; i < 7; i++) {
          sum += byDay.get(dayKey(addDays(start, i)))?.minutes ?? 0;
        }
        const label = `${start.getDate()}/${start.getMonth() + 1}`;
        data.push({ label, value: sum });
        total = sum; // ends at current week
      }
      return { data, active: 3, rangeMinutes: total };
    }
    // monthly: last 6 months
    const months = t("common.months", { returnObjects: true }) as string[];
    const data: { label: string; value: number }[] = [];
    let current = 0;
    const now = new Date();
    for (let m = 5; m >= 0; m--) {
      const date = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const prefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      let sum = 0;
      for (const [key, stat] of byDay) {
        if (key.startsWith(prefix)) sum += stat.minutes;
      }
      data.push({ label: months[date.getMonth()].slice(0, 3), value: sum });
      current = sum;
    }
    return { data, active: 5, rangeMinutes: current };
  }, [sessions, range, t]);

  const hasData = totals.totalSessions > 0;
  const { h: rangeH, m: rangeM } = minutesToHm(chart.rangeMinutes);
  const totalHours = Math.round((totals.totalMinutes / 60) * 10) / 10;

  const bestDayLabel = useMemo(() => {
    if (!totals.bestDay) return "—";
    const date = new Date(totals.bestDay.date + "T12:00:00");
    const months = i18n.t("common.months", { returnObjects: true }) as string[];
    return `${date.getDate()} ${months[date.getMonth()].slice(0, 3)}`;
  }, [totals.bestDay]);

  return (
    <Screen>
      <Text className="mb-5 text-[24px] font-bold tracking-tight text-ink dark:text-ink-invert">
        {t("stats.title")}
      </Text>

      {!hasData ? (
        <EmptyState
          icon="stats-chart-outline"
          title={t("stats.empty")}
          body={t("stats.emptyBody")}
        />
      ) : (
        <>
          <SegmentedControl<Range>
            segments={[
              { value: "daily", label: t("stats.daily") },
              { value: "weekly", label: t("stats.weekly") },
              { value: "monthly", label: t("stats.monthly") },
            ]}
            value={range}
            onChange={setRange}
            className="mb-4"
          />

          {/* Chart card */}
          <Card className="mb-4">
            <View className="mb-5 flex-row items-end justify-between">
              <View>
                <Text className="text-[13px] text-ink-faint dark:text-ink-faintDark">
                  {t("stats.focusTime")} —{" "}
                  {range === "daily"
                    ? t("common.today")
                    : range === "weekly"
                      ? t("common.thisWeek")
                      : t("common.thisMonth")}
                </Text>
                <Text className="mt-1 text-[28px] font-bold text-ink dark:text-ink-invert">
                  {rangeH > 0 ? `${rangeH}${t("common.h")} ` : ""}
                  {rangeM}
                  {t("common.m")}
                </Text>
              </View>
              {trend !== null ? (
                <View
                  className={`flex-row items-center gap-1 rounded-full px-3 py-1.5 ${
                    trend >= 0 ? "bg-success/10" : "bg-danger/10"
                  }`}
                >
                  <Ionicons
                    name={trend >= 0 ? "trending-up" : "trending-down"}
                    size={14}
                    color={trend >= 0 ? "#10B981" : "#F43F5E"}
                  />
                  <Text
                    className={`text-[12px] font-bold ${
                      trend >= 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {trend >= 0 ? "+" : ""}
                    {trend}%
                  </Text>
                </View>
              ) : null}
            </View>
            <BarChart
              data={chart.data}
              activeIndex={chart.active}
              formatValue={(v) => `${v}${t("common.m")}`}
            />
            {trend !== null ? (
              <Text className="mt-3 text-center text-[11px] text-ink-faint dark:text-ink-faintDark">
                {t("stats.productivityTrend")} · {t("stats.vsLastWeek")}
              </Text>
            ) : null}
          </Card>

          {/* Tiles */}
          <View className="mb-3 flex-row gap-3">
            <StatTile
              icon="hourglass"
              color="#6366F1"
              value={`${totalHours}${t("common.h")}`}
              label={t("stats.totalHours")}
            />
            <StatTile
              icon="albums"
              color="#8B5CF6"
              value={`${totals.totalSessions}`}
              label={t("stats.totalSessions")}
            />
          </View>
          <View className="mb-3 flex-row gap-3">
            <StatTile
              icon="flame"
              color="#F59E0B"
              value={`${totals.currentStreak}`}
              label={t("stats.currentStreak")}
            />
            <StatTile
              icon="trophy"
              color="#F43F5E"
              value={`${totals.longestStreak}`}
              label={t("stats.longestStreak")}
            />
          </View>
          <View className="flex-row gap-3">
            <StatTile
              icon="checkmark-done"
              color="#10B981"
              value={`${goalsCompletionRate(goals)}%`}
              label={t("stats.goalCompletion")}
            />
            <StatTile
              icon="star"
              color="#0EA5E9"
              value={bestDayLabel}
              label={t("stats.bestDay")}
            />
          </View>
        </>
      )}
    </Screen>
  );
}
