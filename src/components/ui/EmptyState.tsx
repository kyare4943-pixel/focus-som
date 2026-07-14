import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  return (
    <View className="items-center justify-center px-8 py-16">
      <View className="mb-5 h-20 w-20 items-center justify-center rounded-3xl bg-primary-50 dark:bg-primary/15">
        <Ionicons name={icon} size={36} color="#6366F1" />
      </View>
      <Text className="mb-2 text-center text-[18px] font-semibold text-ink dark:text-ink-invert">
        {title}
      </Text>
      <Text className="mb-6 text-center text-[14px] leading-5 text-ink-faint dark:text-ink-faintDark">
        {body}
      </Text>
      {action}
    </View>
  );
}
