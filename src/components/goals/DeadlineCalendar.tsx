import React, { useMemo, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import { useTranslation } from "react-i18next";

import { dayKey, isSameMonth, isToday, monthGrid, parseISO } from "../../lib/dates";
import { hapticSelect, hapticTap } from "../../lib/haptics";

interface Props {
  visible: boolean;
  /** ISO yyyy-MM-dd, or null for "no deadline" */
  value: string | null;
  onDone: (value: string | null) => void;
  onDismiss: () => void;
}

/** Full month-grid date picker for a goal's deadline — same grid math as the Calendar tab. */
export function DeadlineCalendar({ visible, value, onDone, onDismiss }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const dark = colorScheme === "dark";

  const [cursor, setCursor] = useState(() => (value ? parseISO(value) : new Date()));
  const [picked, setPicked] = useState<string | null>(value);

  React.useEffect(() => {
    if (visible) {
      setPicked(value);
      setCursor(value ? parseISO(value) : new Date());
    }
  }, [visible, value]);

  const grid = useMemo(() => monthGrid(cursor), [cursor]);
  const months = t("common.months", { returnObjects: true }) as string[];
  const weekdays = t("common.weekdaysShort", { returnObjects: true }) as string[];

  const changeMonth = (delta: number) => {
    hapticSelect();
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const bg = dark ? "#0B0E1A" : "#FFFFFF";
  const textPrimary = dark ? "#F1F5F9" : "#1E293B";
  const textMuted = dark ? "#64748B" : "#94A3B8";
  const borderColor = dark ? "#1E2336" : "#E2E8F0";

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onDismiss} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} onPress={onDismiss} />
      <View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: bg,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingBottom: insets.bottom + 16,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: -8 },
          elevation: 20,
        }}
      >
        <View style={{ alignItems: "center", paddingTop: 12, paddingBottom: 4 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: dark ? "#2D3555" : "#CBD5E1" }} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 20, paddingBottom: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: "700", color: textPrimary }}>{t("goals.deadline")}</Text>
          <Pressable onPress={onDismiss} hitSlop={12}>
            <Ionicons name="close-circle" size={28} color={dark ? "#475569" : "#CBD5E1"} />
          </Pressable>
        </View>

        {/* Month nav */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 12 }}>
          <Pressable
            style={{ height: 36, width: 36, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: dark ? "#1E2336" : "#F1F5F9" }}
            onPress={() => changeMonth(-1)}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={18} color="#6366F1" />
          </Pressable>
          <Text style={{ fontSize: 15, fontWeight: "600", color: textPrimary }}>
            {months[cursor.getMonth()]} {cursor.getFullYear()}
          </Text>
          <Pressable
            style={{ height: 36, width: 36, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: dark ? "#1E2336" : "#F1F5F9" }}
            onPress={() => changeMonth(1)}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-forward" size={18} color="#6366F1" />
          </Pressable>
        </View>

        {/* Weekday header */}
        <View style={{ flexDirection: "row", paddingHorizontal: 20, marginBottom: 4 }}>
          {weekdays.map((d) => (
            <Text
              key={d}
              style={{ flex: 1, textAlign: "center", fontSize: 10, fontWeight: "700", textTransform: "uppercase", color: textMuted }}
            >
              {d}
            </Text>
          ))}
        </View>

        {/* Grid */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 20 }}>
          {grid.map((d) => {
            const key = dayKey(d);
            const inMonth = isSameMonth(d, cursor);
            const selected = picked === key;
            const today = isToday(d);
            const past = d < new Date(new Date().setHours(0, 0, 0, 0));
            return (
              <Pressable
                key={key}
                disabled={past}
                style={{ width: `${100 / 7}%`, alignItems: "center", paddingVertical: 4 }}
                onPress={() => {
                  hapticSelect();
                  setPicked(key);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: past }}
              >
                <View
                  style={{
                    height: 36,
                    width: 36,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 12,
                    backgroundColor: selected ? "#6366F1" : today ? (dark ? "#1E2060" : "#EEF2FF") : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: selected ? "700" : "500",
                      color: selected ? "#FFF" : past ? textMuted + "80" : inMonth ? textPrimary : textMuted,
                    }}
                  >
                    {d.getDate()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Actions */}
        <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 20 }}>
          <Pressable
            style={{ flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center", borderWidth: 1, borderColor }}
            onPress={() => {
              hapticTap();
              onDone(null);
            }}
            accessibilityRole="button"
          >
            <Text style={{ fontSize: 14, fontWeight: "600", color: textMuted }}>{t("goals.noDeadline")}</Text>
          </Pressable>
          <Pressable
            style={{ flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center", backgroundColor: "#6366F1" }}
            onPress={() => {
              hapticTap();
              onDone(picked);
            }}
            accessibilityRole="button"
          >
            <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFF" }}>{t("common.save")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
