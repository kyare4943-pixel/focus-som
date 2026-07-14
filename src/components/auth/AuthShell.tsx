import React from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingTop: insets.top + 48,
            paddingBottom: insets.bottom + 32,
            paddingHorizontal: 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="mb-10 items-center">
            <Image
              source={require("../../../assets/profile-icon.png")}
              style={{ width: 88, height: 88, borderRadius: 22, marginBottom: 20 }}
              resizeMode="cover"
            />
            <Text className="text-[13px] font-bold tracking-widest uppercase text-primary mb-1">
              {t("auth.welcomeTitle")}
            </Text>
            <Text className="text-[28px] font-bold tracking-tight text-ink dark:text-ink-invert">
              {title}
            </Text>
            <Text className="mt-2 text-center text-[15px] text-ink-faint dark:text-ink-faintDark">
              {subtitle}
            </Text>
          </View>
          <View className="mx-auto w-full max-w-[420px]">{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
