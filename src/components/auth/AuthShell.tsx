import React, { useEffect } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { LanguageSwitcher } from "./LanguageSwitcher";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

/** Soft, looping glow behind the logo — a continuous "breathing" motion. */
function LogoGlow() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.25 + pulse.value * 0.35,
    transform: [{ scale: 1 + pulse.value * 0.18 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: 110,
          height: 110,
          borderRadius: 32,
          backgroundColor: "#6366F1",
        },
        style,
      ]}
    />
  );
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
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 32,
            paddingHorizontal: 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <LanguageSwitcher />

          <View className="mb-10 items-center">
            <View className="mb-5 items-center justify-center">
              <LogoGlow />
              <Animated.View entering={FadeInDown.duration(700).springify().damping(14)}>
                <Image
                  source={require("../../../assets/profile-icon.png")}
                  style={{ width: 88, height: 88, borderRadius: 22 }}
                  resizeMode="cover"
                />
              </Animated.View>
            </View>
            <Animated.View entering={FadeIn.delay(150).duration(500)}>
              <Text className="text-[13px] font-bold tracking-widest uppercase text-primary mb-1">
                {t("auth.welcomeTitle")}
              </Text>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(220).duration(500)}>
              <Text className="text-[28px] font-bold tracking-tight text-ink dark:text-ink-invert">
                {title}
              </Text>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(280).duration(500)}>
              <Text className="mt-2 text-center text-[15px] text-ink-faint dark:text-ink-faintDark">
                {subtitle}
              </Text>
            </Animated.View>
          </View>
          <Animated.View
            entering={FadeInDown.delay(340).duration(500)}
            className="mx-auto w-full max-w-[420px]"
          >
            {children}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
