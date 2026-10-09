import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, Layout } from "react-native-reanimated";

import { Screen } from "../../src/components/ui/Screen";
import { Card } from "../../src/components/ui/Card";
import { Button } from "../../src/components/ui/Button";
import { ProgressBar } from "../../src/components/ui/ProgressBar";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { SegmentedControl } from "../../src/components/ui/SegmentedControl";
import { ConfirmDialog, type ConfirmRequest } from "../../src/components/ui/ConfirmDialog";

import { useGoalsStore } from "../../src/stores/goals";
import { useSessionsStore } from "../../src/stores/sessions";
import { goalCompletionPercent, goalMinutes } from "../../src/lib/stats";
import { daysUntil } from "../../src/lib/dates";
import { hapticSuccess } from "../../src/lib/haptics";
import { cancelDeadlineReminder } from "../../src/lib/notifications";
import type { Goal } from "../../src/types/models";

function GoalCard({ goal, index }: { goal: Goal; index: number }) {
  const { t } = useTranslation();
  const sessions = useSessionsStore((s) => s.sessions);
  const setCompleted = useGoalsStore((s) => s.setCompleted);
  const deleteGoal = useGoalsStore((s) => s.deleteGoal);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  const minutes = goalMinutes(sessions, goal.id);
  const completion = goalCompletionPercent(goal, sessions);
  const deadlineDays = goal.deadline ? daysUntil(goal.deadline) : null;

  const deadlineLabel =
    deadlineDays === null
      ? null
      : deadlineDays < 0
        ? t("goals.overdue")
        : deadlineDays === 0
          ? t("goals.dueToday")
          : t("goals.daysLeft", { count: deadlineDays });

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).duration(350)}
      layout={Layout.springify().damping(20)}
    >
      <Card className={`mb-3 overflow-hidden ${goal.completed ? "opacity-70" : ""}`}>
        <LinearGradient
          colors={["#F9A8D4", "#DB2777"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          onPress={() => router.push({ pathname: "/goal-form", params: { id: goal.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${t("goals.editGoal")}: ${goal.title}`}
        >
          <View className="flex-row items-start gap-3">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-white/90">
              <Ionicons
                name={goal.icon as keyof typeof Ionicons.glyphMap}
                size={22}
                color={goal.color}
              />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center gap-2">
                <Text
                  className={`flex-1 text-[16px] font-semibold text-white ${
                    goal.completed ? "line-through" : ""
                  }`}
                  numberOfLines={1}
                >
                  {goal.title}
                </Text>
                <View className="rounded-full bg-white/90 px-2 py-0.5">
                  <Text className="text-[13px] font-bold" style={{ color: goal.color }}>
                    {completion}%
                  </Text>
                </View>
              </View>
              {goal.description ? (
                <Text className="mt-0.5 text-[13px] text-white/75" numberOfLines={2}>
                  {goal.description}
                </Text>
              ) : null}
            </View>
          </View>

          <ProgressBar className="mt-4" color={goal.color} progress={completion / 100} />

          <View className="mt-3 flex-row flex-wrap items-center gap-x-4 gap-y-1">
            <Text className="text-[12px] text-white/80">
              {minutes.today}/{goal.dailyTarget} {t("common.min")} {t("goals.progressToday")}
            </Text>
            <Text className="text-[12px] text-white/80">
              {minutes.week}/{goal.weeklyTarget} {t("common.min")} {t("goals.progressWeek")}
            </Text>
            {deadlineLabel ? (
              <View className="flex-row items-center gap-1">
                <Ionicons
                  name="alarm-outline"
                  size={12}
                  color={deadlineDays !== null && deadlineDays <= 1 ? "#FEF08A" : "rgba(255,255,255,0.8)"}
                />
                <Text
                  className="text-[12px]"
                  style={{
                    color: deadlineDays !== null && deadlineDays <= 1 ? "#FEF08A" : "rgba(255,255,255,0.8)",
                  }}
                >
                  {deadlineLabel}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>

        <View className="mt-4 flex-row gap-2 border-t border-white/20 pt-3">
          <Pressable
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-success/10 py-2.5"
            onPress={() => {
              hapticSuccess();
              setCompleted(goal.id, !goal.completed);
            }}
            accessibilityRole="button"
          >
            <Ionicons
              name={goal.completed ? "refresh" : "checkmark-circle"}
              size={16}
              color="#10B981"
            />
            <Text className="text-[13px] font-semibold text-success">
              {goal.completed ? t("goals.markActive") : t("goals.markComplete")}
            </Text>
          </Pressable>
          <Pressable
            className="flex-row items-center justify-center gap-1.5 rounded-xl bg-danger/10 px-4 py-2.5"
            onPress={() =>
              setConfirmReq({
                title: t("goals.deleteGoal"),
                message: t("goals.deleteConfirm"),
                confirmLabel: t("common.delete"),
                destructive: true,
                onConfirm: () => {
                  void cancelDeadlineReminder(goal.id);
                  deleteGoal(goal.id);
                },
              })
            }
            accessibilityRole="button"
            accessibilityLabel={t("goals.deleteGoal")}
          >
            <Ionicons name="trash-outline" size={16} color="#F43F5E" />
          </Pressable>
        </View>
      </Card>

      <ConfirmDialog request={confirmReq} onDismiss={() => setConfirmReq(null)} />
    </Animated.View>
  );
}

export default function Goals() {
  const { t } = useTranslation();
  const goals = useGoalsStore((s) => s.goals);
  const [filter, setFilter] = useState<"active" | "completed">("active");

  const filtered = useMemo(
    () => goals.filter((g) => (filter === "active" ? !g.completed : g.completed)),
    [goals, filter],
  );

  return (
    <Screen>
      <View className="mb-5 flex-row items-center justify-between">
        <Text className="text-[24px] font-bold tracking-tight text-ink dark:text-ink-invert">
          {t("goals.title")}
        </Text>
        <Button
          title={t("goals.newGoal")}
          icon="add"
          onPress={() => router.push("/goal-form")}
        />
      </View>

      <SegmentedControl
        segments={[
          { value: "active", label: t("goals.active") },
          { value: "completed", label: t("goals.completed") },
        ]}
        value={filter}
        onChange={setFilter}
        className="mb-5"
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon="flag-outline"
          title={t("goals.empty")}
          body={t("goals.emptyBody")}
          action={
            filter === "active" ? (
              <Button
                title={t("goals.newGoal")}
                icon="add"
                onPress={() => router.push("/goal-form")}
              />
            ) : undefined
          }
        />
      ) : (
        filtered.map((goal, i) => <GoalCard key={goal.id} goal={goal} index={i} />)
      )}
    </Screen>
  );
}
