import React, { useState } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function Input({ label, error, icon, ...rest }: InputProps) {
  const [focused, setFocused] = useState(false);

  const border = error
    ? "border-danger"
    : focused
      ? "border-primary"
      : "border-line-light dark:border-line-dark";

  return (
    <View className="mb-4">
      {label ? (
        <Text className="mb-2 text-[13px] font-medium text-ink-soft dark:text-ink-softDark">
          {label}
        </Text>
      ) : null}
      <View
        className={`flex-row items-center rounded-2xl border ${border} bg-card-light dark:bg-card-dark px-4`}
      >
        {icon ? (
          <Ionicons
            name={icon}
            size={18}
            color={focused ? "#6366F1" : "#94A3B8"}
            style={{ marginEnd: 10 }}
          />
        ) : null}
        <TextInput
          className="h-13 min-h-[52px] flex-1 text-[16px] text-ink dark:text-ink-invert"
          placeholderTextColor="#94A3B8"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          {...rest}
        />
      </View>
      {error ? (
        <Text className="mt-1.5 text-[12px] text-danger">{error}</Text>
      ) : null}
    </View>
  );
}
