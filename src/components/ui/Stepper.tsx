import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { hapticSelect } from "../../lib/haptics";

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
}

export function Stepper({
  label,
  value,
  onChange,
  step = 5,
  min = 5,
  max = 480,
  suffix = "",
}: StepperProps) {
  const change = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) {
      hapticSelect();
      onChange(next);
    }
  };

  const StepButton = ({ dir }: { dir: -1 | 1 }) => (
    <Pressable
      className="h-9 w-9 items-center justify-center rounded-xl bg-primary-50 dark:bg-primary/15 active:opacity-70"
      onPress={() => change(dir * step)}
      accessibilityRole="button"
      accessibilityLabel={`${dir > 0 ? "+" : "-"}${step} ${label}`}
    >
      <Ionicons name={dir > 0 ? "add" : "remove"} size={18} color="#6366F1" />
    </Pressable>
  );

  return (
    <View className="flex-row items-center justify-between border-b border-line-light py-3.5 dark:border-line-dark">
      <Text className="flex-1 text-[15px] font-medium text-ink dark:text-ink-invert">
        {label}
      </Text>
      <View className="flex-row items-center gap-3">
        <StepButton dir={-1} />
        <Text className="min-w-[64px] text-center text-[15px] font-semibold text-ink dark:text-ink-invert">
          {value}
          {suffix}
        </Text>
        <StepButton dir={1} />
      </View>
    </View>
  );
}
