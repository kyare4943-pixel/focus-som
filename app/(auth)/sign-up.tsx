import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Controller, useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { z } from "zod";

import { AuthShell } from "../../src/components/auth/AuthShell";
import { Input } from "../../src/components/ui/Input";
import { Button } from "../../src/components/ui/Button";
import { signUpWithEmail } from "../../src/lib/authActions";
import { PAYMENTS_ENABLED } from "../../src/config/features";

export default function SignUp() {
  const { t } = useTranslation();
  const [formError, setFormError] = useState<string | null>(null);

  const schema = z.object({
    fullName: z.string().min(2, t("auth.errors.nameMin")),
    email: z.string().email(t("auth.errors.invalidEmail")),
    password: z.string().min(8, t("auth.errors.passwordMin")),
  });

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: standardSchemaResolver(schema),
    defaultValues: { fullName: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit(async ({ fullName, email, password }) => {
    setFormError(null);
    try {
      await signUpWithEmail(email.trim(), password, fullName.trim());
      // Paid build: a new account must subscribe before entering the app.
      router.replace(PAYMENTS_ENABLED ? "/paywall" : "/(tabs)");
    } catch (e) {
      setFormError(e instanceof Error ? e.message : t("auth.errors.generic"));
    }
  });

  return (
    <AuthShell title={t("auth.signUpTitle")} subtitle={t("auth.signUpSubtitle")}>
      <Controller
        control={control}
        name="fullName"
        render={({ field: { onChange, value } }) => (
          <Input
            label={t("auth.fullName")}
            placeholder={t("auth.fullNamePlaceholder")}
            icon="person-outline"
            autoComplete="name"
            value={value}
            onChangeText={onChange}
            error={errors.fullName?.message}
          />
        )}
      />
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
            autoComplete="new-password"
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
        title={t("auth.signUp")}
        size="lg"
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />

      <View className="mt-8 flex-row justify-center gap-1.5">
        <Text className="text-[14px] text-ink-faint dark:text-ink-faintDark">
          {t("auth.haveAccount")}
        </Text>
        <Link href="/(auth)/sign-in" asChild>
          <Pressable accessibilityRole="link">
            <Text className="text-[14px] font-semibold text-primary">
              {t("auth.signIn")}
            </Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}
