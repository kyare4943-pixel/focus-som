import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Controller, useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { z } from "zod";
import { Ionicons } from "@expo/vector-icons";

import { AuthShell } from "../../src/components/auth/AuthShell";
import { Input } from "../../src/components/ui/Input";
import { Button } from "../../src/components/ui/Button";
import { signInWithEmail } from "../../src/lib/authActions";
import { useAuthStore } from "../../src/stores/auth";
import { isSupabaseConfigured } from "../../src/lib/supabase";

export default function SignIn() {
  const { t } = useTranslation();
  const [formError, setFormError] = useState<string | null>(null);

  const schema = z.object({
    email: z.string().email(t("auth.errors.invalidEmail")),
    password: z.string().min(8, t("auth.errors.passwordMin")),
  });

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: standardSchemaResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    try {
      await signInWithEmail(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e) {
      setFormError(e instanceof Error ? e.message : t("auth.errors.generic"));
    }
  });

  const onGuest = () => {
    useAuthStore.getState().enterGuestMode();
    router.replace("/(tabs)");
  };

  return (
    <AuthShell title={t("auth.signInTitle")} subtitle={t("auth.signInSubtitle")}>
      {!isSupabaseConfigured ? (
        <View className="mb-5 flex-row items-start gap-2 rounded-2xl bg-warning/10 p-4">
          <Ionicons name="information-circle" size={18} color="#F59E0B" />
          <Text className="flex-1 text-[13px] leading-5 text-ink-soft dark:text-ink-softDark">
            {t("auth.errors.supabaseMissing")}
          </Text>
        </View>
      ) : null}

      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, value } }) => (
          <Input
            label={t("auth.email")}
            placeholder={t("auth.emailPlaceholder")}
            icon="mail-outline"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={value}
            onChangeText={onChange}
            error={errors.email?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, value } }) => (
          <Input
            label={t("auth.password")}
            placeholder={t("auth.passwordPlaceholder")}
            icon="lock-closed-outline"
            secureTextEntry
            autoComplete="password"
            value={value}
            onChangeText={onChange}
            error={errors.password?.message}
          />
        )}
      />

      {formError ? (
        <Text className="mb-4 text-center text-[13px] text-danger">{formError}</Text>
      ) : null}

      <Button
        title={t("auth.signIn")}
        size="lg"
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />

      <Pressable className="mt-4 py-2" onPress={onGuest} accessibilityRole="button">
        <Text className="text-center text-[14px] font-medium text-ink-faint dark:text-ink-faintDark">
          {t("auth.continueAsGuest")}
        </Text>
      </Pressable>

      <View className="mt-6 flex-row justify-center gap-1.5">
        <Text className="text-[14px] text-ink-faint dark:text-ink-faintDark">
          {t("auth.noAccount")}
        </Text>
        <Link href="/(auth)/sign-up" asChild>
          <Pressable accessibilityRole="link">
            <Text className="text-[14px] font-semibold text-primary">
              {t("auth.signUp")}
            </Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}
