import React from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { hapticSelect } from "../../lib/haptics";

interface ListRowProps {
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  /** renders a switch instead of a chevron */
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  destructive?: boolean;
  last?: boolean;
}

export function ListRow({
  icon,
  iconColor = "#6366F1",
  title,
  subtitle,
  value,
  onPress,
  switchValue,
  onSwitchChange,
  destructive = false,
  last = false,
}: ListRowProps) {
  const isSwitch = switchValue !== undefined;

  const content = (
    <View
      className={`flex-row items-center gap-3 py-3.5 ${
        last ? "" : "border-b border-line-light dark:border-line-dark"
      }`}
    >
      {icon ? (
        <View
          className="h-9 w-9 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${iconColor}1A` }}
        >
          <Ionicons name={icon} size={18} color={destructive ? "#F43F5E" : iconColor} />
        </View>
      ) : null}
      <View className="flex-1">
        <Text
          className={`text-[15px] font-medium ${
            destructive ? "text-danger" : "text-ink dark:text-ink-invert"
          }`}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 text-[12px] text-ink-faint dark:text-ink-faintDark">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text className="text-[14px] text-ink-faint dark:text-ink-faintDark">{value}</Text>
      ) : null}
      {isSwitch ? (
        <Switch
          value={switchValue}
          onValueChange={(v) => {
            hapticSelect();
            onSwitchChange?.(v);
          }}
          trackColor={{ true: "#6366F1", false: "#CBD5E1" }}
          thumbColor="#FFFFFF"
        />
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
      ) : null}
    </View>
  );

  if (onPress && !isSwitch) {
    return (
      <Pressable
        onPress={() => {
          hapticSelect();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        {content}
      </Pressable>
    );
  }
  return content;
}
