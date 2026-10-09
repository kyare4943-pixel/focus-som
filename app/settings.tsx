import React, { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";

import { Card } from "../src/components/ui/Card";
import { ListRow } from "../src/components/ui/ListRow";
import { Stepper } from "../src/components/ui/Stepper";
import { SegmentedControl } from "../src/components/ui/SegmentedControl";
import { AppPickerSheet } from "../src/components/timer/AppPickerSheet";
import { ConfirmDialog, type ConfirmRequest } from "../src/components/ui/ConfirmDialog";

import { useSettingsStore } from "../src/stores/settings";
import { useTimerStore } from "../src/stores/timer";
import { useAuthStore, displayName } from "../src/stores/auth";
import { useIsPro, useSubscriptionStore } from "../src/stores/subscription";
import { PAYMENTS_ENABLED } from "../src/config/features";
import { changeLanguage, isRTL, LANGUAGES } from "../src/i18n";
import { deleteAccount, signOut } from "../src/lib/authActions";
import {
  ensureNotificationPermissions,
  syncRecurringReminders,
} from "../src/lib/notifications";
import { useGoalsStore } from "../src/stores/goals";
import { useSessionsStore } from "../src/stores/sessions";
import { useSyncQueue } from "../src/sync/queue";
import { kv } from "../src/lib/storage";
import { isSupabaseConfigured } from "../src/lib/supabase";
import type { Language, ThemePreference } from "../src/types/models";
import { hapticSuccess } from "../src/lib/haptics";

function SectionTitle({ children }: { children: string }) {
  return (
    <Text className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-faint dark:text-ink-faintDark">
      {children}
    </Text>
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const settings = useSettingsStore();
  const auth = useAuthStore();
  const [busy, setBusy] = useState(false);
  const blockedApps = useTimerStore((s) => s.blockedApps);
  const setBlockedApps = useTimerStore((s) => s.setBlockedApps);
  const timerStatus = useTimerStore((s) => s.status);
  const timerPhase = useTimerStore((s) => s.phase);
  // Blocklist is frozen while a focus session is running — no bypass via Settings.
  const sessionLocked = timerStatus === "running" && timerPhase === "focus";
  const [showAppPicker, setShowAppPicker] = useState(false);
  const isPro = useIsPro();
  const subStatus = useSubscriptionStore((s) => s.status);
  const subEnd = useSubscriptionStore((s) => s.currentPeriodEnd);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  const onLanguage = async (lang: Language) => {
    hapticSuccess();
    settings.setLanguage(lang);
    await changeLanguage(lang);
    if (Platform.OS !== "web" && isRTL(lang) !== isRTL(settings.language)) {
      Alert.alert(t("settings.language"), t("settings.rtlNote"));
    }
  };

  const onNotifToggle = (key: keyof typeof settings.notifications, value: boolean) => {
    settings.setNotificationPref(key, value);
    if (value) void ensureNotificationPermissions();
    void syncRecurringReminders();
  };

  const clearLocalData = () => {
    useGoalsStore.getState().clearAll();
    useSessionsStore.getState().clearAll();
    useSyncQueue.getState().clear();
    kv.delete("focus-guest-mode");
  };

  const onLogout = () => {
    setConfirmReq({
      title: t("settings.logout"),
      message: t("settings.logoutConfirm"),
      confirmLabel: t("settings.logout"),
      destructive: true,
      onConfirm: () => {
        void (async () => {
          setBusy(true);
          try {
            await signOut();
            auth.exitGuestMode();
            clearLocalData();
            router.replace("/(auth)/sign-in");
          } finally {
            setBusy(false);
          }
        })();
      },
    });
  };

  const onDeleteAccount = () => {
    setConfirmReq({
      title: t("settings.deleteAccount"),
      message: t("settings.deleteAccountConfirm"),
      confirmLabel: t("settings.deleteAccount"),
      destructive: true,
      onConfirm: () => {
        void (async () => {
          setBusy(true);
          try {
            await deleteAccount();
            clearLocalData();
            router.replace("/(auth)/sign-in");
          } catch (e) {
            Alert.alert(t("common.error"), e instanceof Error ? e.message : t("common.error"));
          } finally {
            setBusy(false);
          }
        })();
      },
    });
  };

  const email = auth.session?.user.email;
  const name = displayName(auth);

  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: 48,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="mb-2 flex-row items-center gap-3">
          <Pressable
            className="h-10 w-10 items-center justify-center rounded-xl bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark"
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace("/(tabs)");
            }}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
          >
            <Ionicons name="arrow-back" size={20} color="#6366F1" />
          </Pressable>
          <Text className="text-[24px] font-bold tracking-tight text-ink dark:text-ink-invert">
            {t("settings.title")}
          </Text>
        </View>

        {/* Account */}
        <SectionTitle>{t("settings.account")}</SectionTitle>
        <Card>
          <View className="flex-row items-center gap-3">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 dark:bg-primary/15">
              <Ionicons name="person" size={22} color="#6366F1" />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-semibold text-ink dark:text-ink-invert">
                {name ?? t("common.guest")}
              </Text>
              <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
                {auth.session
                  ? `${t("settings.signedInAs")} ${email}`
                  : isSupabaseConfigured
                    ? t("settings.connectPrompt")
                    : t("settings.guestMode")}
              </Text>
            </View>
            {!auth.session && isSupabaseConfigured ? (
              <Pressable
                className="rounded-xl bg-primary px-4 py-2"
                onPress={() => router.push("/(auth)/sign-in")}
                accessibilityRole="button"
              >
                <Text className="text-[13px] font-semibold text-white">
                  {t("auth.signIn")}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Card>

        {/* Premium — only shown on builds where payments are enabled */}
        {PAYMENTS_ENABLED && (
          <>
            <SectionTitle>{t("paywall.sectionTitle")}</SectionTitle>
            <Card>
              <Pressable
                className="flex-row items-center gap-3"
                onPress={() => router.push("/paywall")}
                accessibilityRole="button"
                accessibilityLabel={t("paywall.title")}
              >
                <View
                  className="h-10 w-10 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: isPro ? "#10B98122" : "#6366F122" }}
                >
                  <Ionicons
                    name={isPro ? "star" : "star-outline"}
                    size={20}
                    color={isPro ? "#10B981" : "#6366F1"}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-semibold text-ink dark:text-ink-invert">
                    {isPro ? t("paywall.activeTitle") : t("paywall.title")}
                  </Text>
                  <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
                    {isPro && subEnd
                      ? t("paywall.renewsOn", { date: new Date(subEnd).toLocaleDateString() })
                      : subStatus === "pending"
                        ? t("paywall.pendingShort")
                        : t("paywall.upsell")}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
              </Pressable>
            </Card>
          </>
        )}

        {/* Language */}
        <SectionTitle>{t("settings.language")}</SectionTitle>
        <Card className="p-2">
          {LANGUAGES.map((lang, i) => (
            <Pressable
              key={lang.code}
              className={`flex-row items-center gap-3 rounded-2xl p-3 ${
                settings.language === lang.code ? "bg-primary-50 dark:bg-primary/15" : ""
              }`}
              onPress={() => void onLanguage(lang.code)}
              accessibilityRole="radio"
              accessibilityState={{ checked: settings.language === lang.code }}
            >
              <Text className="text-[22px]">{lang.flag}</Text>
              <Text className="flex-1 text-[15px] font-medium text-ink dark:text-ink-invert">
                {lang.label}
              </Text>
              {settings.language === lang.code ? (
                <Ionicons name="checkmark-circle" size={20} color="#6366F1" />
              ) : null}
            </Pressable>
          ))}
        </Card>

        {/* Theme */}
        <SectionTitle>{t("settings.theme")}</SectionTitle>
        <SegmentedControl<ThemePreference>
          segments={[
            { value: "light", label: t("settings.themeLight") },
            { value: "dark", label: t("settings.themeDark") },
            { value: "system", label: t("settings.themeSystem") },
          ]}
          value={settings.theme}
          onChange={(theme) => settings.setTheme(theme)}
        />

        {/* Timer */}
        <SectionTitle>{t("settings.timerSection")}</SectionTitle>
        <Card>
          <Stepper
            label={t("settings.dailyGoalMinutes")}
            value={settings.dailyGoalMinutes}
            min={15}
            max={960}
            step={15}
            onChange={settings.setDailyGoalMinutes}
          />
          <ListRow
            icon={sessionLocked ? "lock-closed" : "hand-left"}
            iconColor="#EF4444"
            title="Blocked apps"
            subtitle={
              sessionLocked
                ? "Locked until the timer ends"
                : "Apps that can't open during focus"
            }
            value={blockedApps.length > 0 ? String(blockedApps.length) : undefined}
            onPress={() => {
              if (!sessionLocked) setShowAppPicker(true);
            }}
          />
          <ListRow
            icon="cafe"
            iconColor="#10B981"
            title={t("timer.autoStartBreak")}
            switchValue={settings.autoStartBreak}
            onSwitchChange={settings.setAutoStartBreak}
          />
          <ListRow
            icon="repeat"
            iconColor="#0EA5E9"
            title={t("timer.autoStartNext")}
            switchValue={settings.autoStartNext}
            onSwitchChange={settings.setAutoStartNext}
          />
          <ListRow
            icon="volume-high"
            iconColor="#8B5CF6"
            title={t("settings.sound")}
            switchValue={settings.soundEnabled}
            onSwitchChange={settings.setSoundEnabled}
          />
          <ListRow
            icon="phone-portrait"
            iconColor="#F59E0B"
            title={t("settings.vibration")}
            switchValue={settings.vibrationEnabled}
            onSwitchChange={settings.setVibrationEnabled}
            last
          />
        </Card>

        {/* Notifications */}
        <SectionTitle>{t("settings.notificationsSection")}</SectionTitle>
        <Card>
          <ListRow
            icon="timer"
            title={t("settings.notifSessions")}
            switchValue={settings.notifications.sessions}
            onSwitchChange={(v) => onNotifToggle("sessions", v)}
          />
          <ListRow
            icon="cafe"
            iconColor="#10B981"
            title={t("settings.notifBreaks")}
            switchValue={settings.notifications.breaks}
            onSwitchChange={(v) => onNotifToggle("breaks", v)}
          />
          <ListRow
            icon="today"
            iconColor="#0EA5E9"
            title={t("settings.notifDailyGoal")}
            switchValue={settings.notifications.dailyGoal}
            onSwitchChange={(v) => onNotifToggle("dailyGoal", v)}
          />
          <ListRow
            icon="alarm"
            iconColor="#F59E0B"
            title={t("settings.notifDeadlines")}
            switchValue={settings.notifications.deadlines}
            onSwitchChange={(v) => onNotifToggle("deadlines", v)}
          />
          <ListRow
            icon="flame"
            iconColor="#F43F5E"
            title={t("settings.notifStreak")}
            switchValue={settings.notifications.streak}
            onSwitchChange={(v) => onNotifToggle("streak", v)}
            last
          />
        </Card>

        {/* About + account actions */}
        <SectionTitle>{t("settings.about")}</SectionTitle>
        <Card>
          <ListRow
            icon="information-circle"
            title={t("settings.version")}
            value={Constants.expoConfig?.version ?? "1.0.0"}
          />
          {auth.session ? (
            <>
              <ListRow
                icon="log-out"
                iconColor="#F59E0B"
                title={t("settings.logout")}
                onPress={busy ? undefined : onLogout}
              />
              <ListRow
                icon="trash"
                title={t("settings.deleteAccount")}
                destructive
                onPress={busy ? undefined : onDeleteAccount}
                last
              />
            </>
          ) : (
            <ListRow
              icon="log-out"
              iconColor="#F59E0B"
              title={auth.guestMode && !auth.session ? t("auth.signIn") : t("settings.logout")}
              onPress={() => {
                auth.exitGuestMode();
                router.replace("/(auth)/sign-in");
              }}
              last
            />
          )}
        </Card>
      </ScrollView>

      <AppPickerSheet
        visible={showAppPicker}
        selected={blockedApps}
        onDone={(apps) => {
          setBlockedApps(apps);
          setShowAppPicker(false);
        }}
        onDismiss={() => setShowAppPicker(false)}
      />

      <ConfirmDialog request={confirmReq} onDismiss={() => setConfirmReq(null)} />
    </View>
  );
}
