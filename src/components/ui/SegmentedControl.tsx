import React from "react";
import { Pressable, Text, View } from "react-native";
import { hapticSelect } from "../../lib/haptics";

interface Segment<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  className = "",
}: SegmentedControlProps<T>) {
  return (
    <View
      className={`flex-row rounded-2xl bg-line-light/70 dark:bg-line-dark/60 p-1 ${className}`}
      accessibilityRole="tablist"
    >
      {segments.map((segment) => {
        const active = segment.value === value;
        return (
          <Pressable
            key={segment.value}
            className={`flex-1 items-center justify-center rounded-xl py-2.5 ${
              active ? "bg-card-light dark:bg-card-dark shadow-sm" : ""
            }`}
            onPress={() => {
              if (!active) {
                hapticSelect();
                onChange(segment.value);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text
              className={`text-[13px] font-semibold ${
                active
                  ? "text-ink dark:text-ink-invert"
                  : "text-ink-faint dark:text-ink-faintDark"
              }`}
              numberOfLines={1}
            >
              {segment.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
