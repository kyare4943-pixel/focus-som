import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";

import { AuthShell } from "../../src/components/auth/AuthShell";
import { Button } from "../../src/components/ui/Button";
import { resendVerification } from "../../src/lib/authActions";

export default function VerifyEmail() {
  const { t } = useTranslation();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [resent, setResent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onResend = async () => {
    if (!email) return;
    setLoading(true);
    setError(null);
    try {
      await resendVerification(email);
      setResent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("auth.errors.generic"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t("auth.verifyTitle")} subtitle="">
      <View className="items-center rounded-3xl bg-primary-50 p-6 dark:bg-primary/15">
        <Ionicons name="mail-unread-outline" size={40} color="#6366F1" />
        <Text className="mt-4 text-center text-[15px] leading-6 text-ink-soft dark:text-ink-softDark">
          {t("auth.verifyBody", { email: email ?? "" })}
        </Text>
      </View>

      {resent ? (
        <Text className="mt-5 text-center text-[13px] text-success">
          {t("auth.emailResent")}
        </Text>
      ) : null}
      {error ? (
        <Text className="mt-5 text-center text-[13px] text-danger">{error}</Text>
      ) : null}

      <View className="mt-6 gap-3">
        <Button
          title={t("auth.resendEmail")}
          variant="secondary"
          icon="refresh"
          loading={loading}
          onPress={() => void onResend()}
        />
        <Link href="/(auth)/sign-in" asChild>
          <Pressable className="py-2" accessibilityRole="link">
            <Text className="text-center text-[14px] font-medium text-primary">
              {t("auth.backToSignIn")}
            </Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}
