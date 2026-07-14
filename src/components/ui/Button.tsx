import React from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { hapticTap } from "../../lib/haptics";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends Omit<PressableProps, "children"> {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  size?: "md" | "lg";
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({
  title,
  onPress,
  variant = "primary",
  icon,
  loading = false,
  disabled = false,
  size = "md",
  className = "",
  ...rest
}: ButtonProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const height = size === "lg" ? "h-14" : "h-12";
  const textSize = size === "lg" ? "text-[17px]" : "text-[15px]";
  const inactive = disabled || loading;

  const label = (color: string) => (
    <View className="flex-row items-center justify-center gap-2">
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        icon && <Ionicons name={icon} size={size === "lg" ? 20 : 18} color={color} />
      )}
      <Text
        className={`font-semibold ${textSize}`}
        style={{ color }}
        numberOfLines={1}
      >
        {title}
      </Text>
    </View>
  );

  const press = () => {
    if (inactive) return;
    hapticTap();
    onPress?.();
  };

  const common = {
    onPress: press,
    onPressIn: () => {
      scale.value = withSpring(0.97, { damping: 20, stiffness: 400 });
    },
    onPressOut: () => {
      scale.value = withSpring(1, { damping: 20, stiffness: 400 });
    },
    disabled: inactive,
    accessibilityRole: "button" as const,
    accessibilityLabel: title,
    accessibilityState: { disabled: inactive, busy: loading },
    style: animatedStyle,
    ...rest,
  };

  if (variant === "primary") {
    return (
      <AnimatedPressable
        {...common}
        className={`overflow-hidden rounded-2xl ${inactive ? "opacity-60" : ""} ${className}`}
      >
        <LinearGradient
          colors={["#6366F1", "#8B5CF6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className={`${height} items-center justify-center rounded-2xl px-6`}
          style={{ minHeight: size === "lg" ? 56 : 48, justifyContent: "center" }}
        >
          {label("#FFFFFF")}
        </LinearGradient>
      </AnimatedPressable>
    );
  }

  const variantClasses: Record<Exclude<Variant, "primary">, string> = {
    secondary:
      "bg-primary-50 dark:bg-primary/15 border border-primary-100 dark:border-primary/20",
    ghost: "bg-transparent",
    danger: "bg-danger/10 border border-danger/20",
  };
  const textColor =
    variant === "danger" ? "#F43F5E" : variant === "ghost" ? "#6366F1" : "#4F46E5";

  return (
    <AnimatedPressable
      {...common}
      className={`${height} items-center justify-center rounded-2xl px-6 ${variantClasses[variant]} ${inactive ? "opacity-60" : ""} ${className}`}
    >
      {label(textColor)}
    </AnimatedPressable>
  );
}
