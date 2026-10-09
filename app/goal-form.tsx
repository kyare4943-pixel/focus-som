import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Controller, useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { z } from "zod";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Input } from "../src/components/ui/Input";
import { Button } from "../src/components/ui/Button";
import { Stepper } from "../src/components/ui/Stepper";
import { Card } from "../src/components/ui/Card";
import { AppPickerSheet } from "../src/components/timer/AppPickerSheet";
import { DeadlineCalendar } from "../src/components/goals/DeadlineCalendar";
import { useGoalsStore } from "../src/stores/goals";
import {
  cancelGoalReminder,
  scheduleDeadlineReminder,
  scheduleGoalReminder,
} from "../src/lib/notifications";
import { parseISO } from "../src/lib/dates";
import { labelForPackage } from "../src/lib/installedApps";
import { hapticSuccess, hapticTap } from "../src/lib/haptics";

export const GOAL_COLORS = [
  "#6366F1", "#8B5CF6", "#EC4899", "#F43F5E", "#F59E0B",
  "#10B981", "#0EA5E9", "#64748B",
];

export const GOAL_ICONS = [
  "book", "code-slash", "barbell", "school", "briefcase",
  "brush", "musical-notes", "language", "heart", "leaf",
  "rocket", "flag",
] as const;

export default function GoalForm() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const goals = useGoalsStore((s) => s.goals);
  const addGoal = useGoalsStore((s) => s.addGoal);
  const updateGoal = useGoalsStore((s) => s.updateGoal);

  const existing = useMemo(() => goals.find((g) => g.id === id) ?? null, [goals, id]);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/goals");
  };

  const [color, setColor] = useState(existing?.color ?? GOAL_COLORS[0]);
  const [icon, setIcon] = useState<string>(existing?.icon ?? GOAL_ICONS[0]);
  const [dailyTarget, setDailyTarget] = useState(existing?.dailyTarget ?? 30);
  const [weeklyTarget, setWeeklyTarget] = useState(existing?.weeklyTarget ?? 150);
  const [deadline, setDeadline] = useState<string | null>(existing?.deadline ?? null);
  const [showDeadlineCalendar, setShowDeadlineCalendar] = useState(false);
  const [blockedApps, setBlockedApps] = useState<string[]>(existing?.blockedApps ?? []);
  const [showAppPicker, setShowAppPicker] = useState(false);
  const [reminderHours, setReminderHours] = useState<number | null>(
    existing?.reminderIntervalHours ?? null,
  );
  const [reminderMessage, setReminderMessage] = useState(existing?.reminderMessage ?? "");

  const schema = z.object({
    title: z.string().min(1, t("goals.errors.titleRequired")),
    description: z.string(),
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: standardSchemaResolver(schema),
    defaultValues: {
      title: existing?.title ?? "",
      description: existing?.description ?? "",
    },
  });

  const reminderChoices = [1, 2, 3, 4, 6, 8];
  const deadlineLabel = useMemo(() => {
    if (!deadline) return t("goals.noDeadline");
    const d = parseISO(deadline);
    const months = t("common.months", { returnObjects: true }) as string[];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }, [deadline, t]);

  const onSubmit = handleSubmit(({ title, description }) => {
    const draft = {
      title: title.trim(),
      description: description.trim(),
      dailyTarget,
      weeklyTarget,
      deadline,
      color,
      icon,
      blockedApps,
      reminderIntervalHours: reminderHours,
      reminderMessage: reminderMessage.trim() || null,
    };
    hapticSuccess();
    if (existing) {
      updateGoal(existing.id, draft);
      const updated = useGoalsStore.getState().goals.find((g) => g.id === existing.id);
      if (updated) {
        void scheduleDeadlineReminder(updated);
        if (updated.reminderIntervalHours && updated.reminderMessage) {
          void scheduleGoalReminder(updated);
        } else {
          void cancelGoalReminder(updated.id);
        }
      }
    } else {
      const goal = addGoal(draft);
      void scheduleDeadlineReminder(goal);
      if (goal.reminderIntervalHours && goal.reminderMessage) {
        void scheduleGoalReminder(goal);
      }
    }
    close();
  });

  return (
    <View
      className="flex-1 bg-canvas-light dark:bg-canvas-dark"
      style={{ paddingTop: Platform.OS === "ios" ? 12 : insets.top + 8 }}
    >
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between px-5 pb-3">
          <Pressable
            className="h-10 w-10 items-center justify-center rounded-xl bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark"
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
          >
            <Ionicons name="close" size={20} color="#94A3B8" />
          </Pressable>
          <Text className="text-[17px] font-semibold text-ink dark:text-ink-invert">
            {existing ? t("goals.editGoal") : t("goals.newGoal")}
          </Text>
          <View className="w-10" />
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Controller
            control={control}
            name="title"
            render={({ field: { onChange, value } }) => (
              <Input
                label={t("goals.goalTitle")}
                placeholder={t("goals.goalTitlePlaceholder")}
                value={value}
                onChangeText={onChange}
                error={errors.title?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, value } }) => (
              <Input
                label={`${t("goals.description")} (${t("common.optional")})`}
                placeholder={t("goals.descriptionPlaceholder")}
                value={value}
                onChangeText={onChange}
                multiline
                numberOfLines={3}
                style={{ minHeight: 80, textAlignVertical: "top", paddingTop: 14 }}
              />
            )}
          />

          {/* Targets */}
          <Card className="mb-4">
            <Stepper
              label={t("goals.dailyTarget")}
              value={dailyTarget}
              min={5}
              max={720}
              step={5}
              onChange={setDailyTarget}
            />
            <View className="pb-0">
              <Stepper
                label={t("goals.weeklyTarget")}
                value={weeklyTarget}
                min={5}
                max={5000}
                step={15}
                onChange={setWeeklyTarget}
              />
            </View>
          </Card>

          {/* Deadline — pick an exact date from a calendar */}
          <Text className="mb-2 text-[13px] font-medium text-ink-soft dark:text-ink-softDark">
            {t("goals.deadline")}
          </Text>
          <Pressable
            className="mb-5 flex-row items-center justify-between rounded-2xl border border-line-light bg-card-light p-4 dark:border-line-dark dark:bg-card-dark"
            onPress={() => {
              hapticTap();
              setShowDeadlineCalendar(true);
            }}
            accessibilityRole="button"
          >
            <View className="flex-row items-center gap-3">
              <Ionicons name="calendar-outline" size={18} color="#6366F1" />
              <Text
                className={`text-[14px] font-medium ${
                  deadline ? "text-ink dark:text-ink-invert" : "text-ink-faint dark:text-ink-faintDark"
                }`}
              >
                {deadlineLabel}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
          </Pressable>

          {/* Color */}
          <Text className="mb-2 text-[13px] font-medium text-ink-soft dark:text-ink-softDark">
            {t("goals.color")}
          </Text>
          <View className="mb-5 flex-row flex-wrap gap-3">
            {GOAL_COLORS.map((c) => (
              <Pressable
                key={c}
                className="h-11 w-11 items-center justify-center rounded-full"
                style={{ backgroundColor: c }}
                onPress={() => setColor(c)}
                accessibilityRole="button"
                accessibilityState={{ selected: color === c }}
              >
                {color === c ? (
                  <Ionicons name="checkmark" size={20} color="#fff" />
                ) : null}
              </Pressable>
            ))}
          </View>

          {/* Icon */}
          <Text className="mb-2 text-[13px] font-medium text-ink-soft dark:text-ink-softDark">
            {t("goals.icon")}
          </Text>
          <View className="mb-8 flex-row flex-wrap gap-3">
            {GOAL_ICONS.map((name) => {
              const active = icon === name;
              return (
                <Pressable
                  key={name}
                  className={`h-12 w-12 items-center justify-center rounded-2xl border ${
                    active
                      ? "border-transparent"
                      : "border-line-light dark:border-line-dark bg-card-light dark:bg-card-dark"
                  }`}
                  style={active ? { backgroundColor: `${color}22` } : undefined}
                  onPress={() => setIcon(name)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Ionicons name={name} size={20} color={active ? color : "#94A3B8"} />
                </Pressable>
              );
            })}
          </View>

          {/* Blocked apps for this goal */}
          <Text className="mb-2 text-[13px] font-medium text-ink-soft dark:text-ink-softDark">
            {t("goals.blockedAppsSection")}
          </Text>
          <Pressable
            className="mb-2 flex-row items-center justify-between rounded-2xl border border-line-light bg-card-light p-4 dark:border-line-dark dark:bg-card-dark"
            onPress={() => {
              hapticTap();
              setShowAppPicker(true);
            }}
            accessibilityRole="button"
          >
            <View className="flex-row items-center gap-3">
              <View className="h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: "#EF44441A" }}>
                <Ionicons name="hand-left" size={18} color="#EF4444" />
              </View>
              <View>
                <Text className="text-[14px] font-semibold text-ink dark:text-ink-invert">
                  {blockedApps.length === 0
                    ? t("goals.chooseBlockedApps")
                    : t("goals.appsBlocked", { count: blockedApps.length })}
                </Text>
                <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
                  {t("goals.blockedAppsNote")}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
          </Pressable>
          {blockedApps.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 mb-5"
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              {blockedApps.map((id) => {
                const app = labelForPackage(id);
                return (
                  <View
                    key={id}
                    className="flex-row items-center gap-1.5 rounded-full border px-3 py-1.5"
                    style={{ borderColor: "#EF444455", backgroundColor: "#EF44440D" }}
                  >
                    <Text style={{ fontSize: 14 }}>{app.emoji}</Text>
                    <Text className="text-[12px] font-medium text-ink-soft dark:text-ink-softDark">
                      {app.name}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <View className="mb-5" />
          )}

          {/* Recurring custom reminder */}
          <Text className="mb-2 text-[13px] font-medium text-ink-soft dark:text-ink-softDark">
            {t("goals.reminderSection")}
          </Text>
          <View className="mb-3 flex-row flex-wrap gap-2">
            <Pressable
              className={`rounded-full border px-4 py-2 ${
                reminderHours === null
                  ? "border-primary bg-primary-50 dark:bg-primary/15"
                  : "border-line-light dark:border-line-dark bg-card-light dark:bg-card-dark"
              }`}
              onPress={() => {
                hapticTap();
                setReminderHours(null);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: reminderHours === null }}
            >
              <Text
                className={`text-[13px] font-medium ${
                  reminderHours === null ? "text-primary" : "text-ink-soft dark:text-ink-softDark"
                }`}
              >
                {t("goals.reminderOff")}
              </Text>
            </Pressable>
            {reminderChoices.map((h) => {
              const active = reminderHours === h;
              return (
                <Pressable
                  key={h}
                  className={`rounded-full border px-4 py-2 ${
                    active
                      ? "border-primary bg-primary-50 dark:bg-primary/15"
                      : "border-line-light dark:border-line-dark bg-card-light dark:bg-card-dark"
                  }`}
                  onPress={() => {
                    hapticTap();
                    setReminderHours(h);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    className={`text-[13px] font-medium ${
                      active ? "text-primary" : "text-ink-soft dark:text-ink-softDark"
                    }`}
                  >
                    {t("goals.everyNHours", { count: h })}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {reminderHours !== null ? (
            <Input
              label={t("goals.reminderMessage")}
              placeholder={t("goals.reminderMessagePlaceholder")}
              value={reminderMessage}
              onChangeText={setReminderMessage}
            />
          ) : null}

          <Button
            title={t("common.save")}
            size="lg"
            className="mt-3"
            onPress={() => void onSubmit()}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <DeadlineCalendar
        visible={showDeadlineCalendar}
        value={deadline}
        onDone={(v) => {
          setDeadline(v);
          setShowDeadlineCalendar(false);
        }}
        onDismiss={() => setShowDeadlineCalendar(false)}
      />
      <AppPickerSheet
        visible={showAppPicker}
        selected={blockedApps}
        onDone={(apps) => {
          setBlockedApps(apps);
          setShowAppPicker(false);
        }}
        onDismiss={() => setShowAppPicker(false)}
      />
    </View>
  );
}
