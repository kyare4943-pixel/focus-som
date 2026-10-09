import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../src/components/ui/Button";
import { Input } from "../src/components/ui/Input";
import { PAYMENTS_ENABLED, PLANS, type PlanId } from "../src/config/features";
import { useAuthStore } from "../src/stores/auth";
import { useIsPro, useSubscriptionStore } from "../src/stores/subscription";
import { signOut } from "../src/lib/authActions";
import {
  detectCarrier,
  isValidPhone,
  pullSubscription,
  startCheckout,
  verifyPending,
} from "../src/lib/payments";
import { hapticSuccess, hapticTap, hapticWarning } from "../src/lib/haptics";

type Phase = "choose" | "processing" | "pending" | "done" | "error";

export default function Paywall() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const session = useAuthStore((s) => s.session);
  const isPro = useIsPro();
  const periodEnd = useSubscriptionStore((s) => s.currentPeriodEnd);

  const [plan, setPlan] = useState<PlanId>("yearly");
  const [phone, setPhone] = useState("");
  const [phase, setPhase] = useState<Phase>("choose");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const carrier = useMemo(() => detectCarrier(phone), [phone]);
  const phoneValid = isValidPhone(phone);

  // "Gate mode": a signed-in account on a paid build with no active
  // subscription — the paywall is mandatory and can't be dismissed into the app.
  const isGate = PAYMENTS_ENABLED && !!session && !isPro && phase !== "done";

  const enterApp = () => router.replace("/(tabs)");

  const close = () => {
    if (isGate) {
      // The only way past the gate without paying is to sign out.
      void signOut().finally(() => {
        useSubscriptionStore.getState().reset();
        router.replace("/(auth)/sign-in");
      });
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  };

  // Already Premium — show the confirmation state.
  useEffect(() => {
    if (isPro) setPhase("done");
  }, [isPro]);

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  const pollForActivation = () => {
    let tries = 0;
    pollRef.current = setInterval(async () => {
      tries += 1;
      const status = await verifyPending();
      if (status === "active") {
        if (pollRef.current) clearInterval(pollRef.current);
        hapticSuccess();
        setPhase("done");
      } else if (status === "failed" || tries > 20) {
        if (pollRef.current) clearInterval(pollRef.current);
        setPhase("error");
        setErrorMsg(t("paywall.failed"));
      }
    }, 3000);
  };

  const onPay = async () => {
    if (!phoneValid) {
      hapticWarning();
      setErrorMsg(t("paywall.invalidPhone"));
      return;
    }
    hapticTap();
    setErrorMsg(null);
    setPhase("processing");
    const result = await startCheckout(plan, phone);

    if (result.status === "active") {
      hapticSuccess();
      setPhase("done");
    } else if (result.status === "pending") {
      setPhase("pending");
      pollForActivation();
    } else if (result.status === "error" && result.message === "sign_in_required") {
      setPhase("error");
      setErrorMsg(t("paywall.signInRequired"));
    } else if (result.status === "error" && result.message === "payments_not_configured") {
      setPhase("error");
      setErrorMsg(t("paywall.notConfigured"));
    } else {
      setPhase("error");
      setErrorMsg(
        result.status === "failed" && result.reason === "insufficient_balance"
          ? t("paywall.insufficient")
          : result.message && result.message.trim()
            ? result.message
            : t("paywall.failed"),
      );
    }
  };

  const features = [
    { icon: "hand-left" as const, label: t("paywall.featureBlock") },
    { icon: "cloud-done" as const, label: t("paywall.featureSync") },
  ];

  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {isGate ? (
          <Pressable
            className="mb-2 flex-row items-center gap-1.5 self-start rounded-full px-2 py-1"
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t("settings.logout")}
          >
            <Ionicons name="log-out-outline" size={18} color="#94A3B8" />
            <Text className="text-[13px] font-medium text-ink-faint dark:text-ink-faintDark">
              {t("settings.logout")}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            className="mb-2 h-10 w-10 items-center justify-center rounded-full"
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
          >
            <Ionicons name="close" size={24} color="#94A3B8" />
          </Pressable>
        )}

        {/* Hero */}
        <View className="mb-6 overflow-hidden rounded-3xl">
          <LinearGradient
            colors={["#6366F1", "#8B5CF6", "#A855F7"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 24 }}
          >
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
              <Ionicons name="star" size={24} color="#fff" />
            </View>
            <Text className="mt-4 text-[24px] font-bold text-white">
              {t("paywall.title")}
            </Text>
            <Text className="mt-1 text-[14px] leading-5 text-white/80">
              {t("paywall.subtitle")}
            </Text>
          </LinearGradient>
        </View>

        {phase === "done" ? (
          <View className="items-center py-8">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-success/15">
              <Ionicons name="checkmark-circle" size={40} color="#10B981" />
            </View>
            <Text className="mt-4 text-[18px] font-bold text-ink dark:text-ink-invert">
              {t("paywall.activeTitle")}
            </Text>
            {periodEnd ? (
              <Text className="mt-1 text-[13px] text-ink-faint dark:text-ink-faintDark">
                {t("paywall.renewsOn", {
                  date: new Date(periodEnd).toLocaleDateString(),
                })}
              </Text>
            ) : null}
            <Button
              title={t("paywall.enterApp")}
              size="lg"
              className="mt-8 w-full"
              onPress={() => (router.canGoBack() ? close() : enterApp())}
            />
          </View>
        ) : (
          <>
            {isGate ? (
              <Text className="mb-4 text-center text-[13px] font-medium text-ink-faint dark:text-ink-faintDark">
                {t("paywall.gateNote")}
              </Text>
            ) : null}

            {/* Feature list */}
            <View className="mb-6 gap-3">
              {features.map((f) => (
                <View key={f.icon} className="flex-row items-center gap-3">
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-50 dark:bg-primary/15">
                    <Ionicons name={f.icon} size={18} color="#6366F1" />
                  </View>
                  <Text className="flex-1 text-[15px] text-ink dark:text-ink-invert">
                    {f.label}
                  </Text>
                  <Ionicons name="checkmark" size={18} color="#10B981" />
                </View>
              ))}
            </View>

            {/* Plans */}
            <View className="mb-6 gap-3">
              {(Object.keys(PLANS) as PlanId[]).map((id) => {
                const p = PLANS[id];
                const selected = plan === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => {
                      hapticTap();
                      setPlan(id);
                    }}
                    className={`flex-row items-center justify-between rounded-2xl border-2 p-4 ${
                      selected
                        ? "border-primary bg-primary-50 dark:bg-primary/15"
                        : "border-line-light dark:border-line-dark bg-card-light dark:bg-card-dark"
                    }`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                  >
                    <View>
                      <Text className="text-[15px] font-semibold text-ink dark:text-ink-invert">
                        {t(`paywall.plan_${id}`)}
                      </Text>
                      <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
                        {t(`paywall.plan_${id}_note`)}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Text className="text-[16px] font-bold text-ink dark:text-ink-invert">
                        {p.label}
                        <Text className="text-[12px] font-normal text-ink-faint dark:text-ink-faintDark">
                          /{t(`paywall.per_${p.period}`)}
                        </Text>
                      </Text>
                      <Ionicons
                        name={selected ? "radio-button-on" : "radio-button-off"}
                        size={20}
                        color={selected ? "#6366F1" : "#94A3B8"}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {!session ? (
              <View className="mb-4 flex-row items-start gap-2 rounded-2xl bg-warning/10 p-4">
                <Ionicons name="information-circle" size={18} color="#F59E0B" />
                <Text className="flex-1 text-[13px] leading-5 text-ink-soft dark:text-ink-softDark">
                  {t("paywall.signInRequired")}
                </Text>
              </View>
            ) : (
              <>
                <Input
                  label={t("paywall.phoneLabel")}
                  icon="call-outline"
                  keyboardType="phone-pad"
                  placeholder="61XXXXXXX"
                  maxLength={12}
                  value={phone}
                  onChangeText={(v) => {
                    setPhone(v);
                    setErrorMsg(null);
                  }}
                  editable={phase === "choose" || phase === "error"}
                />
                {carrier ? (
                  <View className="mb-2 flex-row items-center gap-1.5">
                    <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                    <Text className="text-[12px] text-ink-faint dark:text-ink-faintDark">
                      {t("paywall.detected", { carrier: carrier.name })}
                    </Text>
                  </View>
                ) : null}
              </>
            )}

            {errorMsg ? (
              <Text className="mb-3 text-[13px] text-danger">{errorMsg}</Text>
            ) : null}

            {phase === "pending" ? (
              <View className="items-center rounded-2xl bg-primary-50 p-5 dark:bg-primary/15">
                <Ionicons name="phone-portrait-outline" size={28} color="#6366F1" />
                <Text className="mt-2 text-center text-[14px] font-medium text-ink dark:text-ink-invert">
                  {t("paywall.approveOnPhone")}
                </Text>
                <Text className="mt-1 text-center text-[12px] text-ink-faint dark:text-ink-faintDark">
                  {t("paywall.waiting")}
                </Text>
              </View>
            ) : (
              <Button
                title={
                  session
                    ? t("paywall.payWith", {
                        carrier: carrier?.name ?? t("paywall.mobileMoney"),
                      })
                    : t("auth.signIn")
                }
                size="lg"
                icon="lock-closed"
                loading={phase === "processing"}
                disabled={!!session && !phoneValid}
                onPress={() => {
                  if (!session) {
                    router.replace("/(auth)/sign-in");
                    return;
                  }
                  void onPay();
                }}
              />
            )}

            <Text className="mt-4 text-center text-[11px] leading-4 text-ink-faint dark:text-ink-faintDark">
              {t("paywall.disclaimer")}
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}
