import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";

import { appById, POPULAR_APPS, type AppInfo } from "../../lib/installedApps";
import { hapticSelect, hapticTap } from "../../lib/haptics";
import { getInstalledApps, isAppBlockingAvailable } from "../../../modules/app-blocker";

interface Props {
  visible: boolean;
  selected: string[];
  onDone: (selected: string[]) => void;
  onDismiss: () => void;
}

const ALL = "all" as const;
type Filter = typeof ALL | AppInfo["category"];

export function AppPickerSheet({ visible, selected, onDone, onDismiss }: Props) {
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const dark = colorScheme === "dark";

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>(ALL);
  const [draft, setDraft] = useState<string[]>(selected);

  useEffect(() => {
    if (visible) {
      setDraft(selected);
      setSearch("");
      setFilter(ALL);
    }
  }, [visible]);

  // Real installed apps on an Android dev/EAS build; curated list elsewhere.
  const allApps = useMemo<AppInfo[]>(() => {
    if (!visible) return [];
    if (isAppBlockingAvailable) {
      const installed = getInstalledApps();
      if (installed.length > 0) {
        return installed.map((app) => {
          const known = appById(app.packageName);
          return {
            id: app.packageName,
            name: app.name,
            emoji: known?.emoji ?? "📱",
            category: known?.category ?? "installed",
          };
        });
      }
    }
    return POPULAR_APPS;
  }, [visible]);

  const categories = useMemo<Filter[]>(() => {
    const present = Array.from(new Set(allApps.map((a) => a.category)));
    return present.length > 1 ? [ALL, ...present] : [];
  }, [allApps]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return allApps.filter(
      (a) =>
        (filter === ALL || a.category === filter) &&
        a.name.toLowerCase().includes(q),
    );
  }, [allApps, search, filter]);

  const toggle = (id: string) => {
    hapticSelect();
    setDraft((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectAll = () => {
    hapticTap();
    const ids = filtered.map((a) => a.id);
    const allSelected = ids.every((id) => draft.includes(id));
    if (allSelected) {
      setDraft((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setDraft((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleDone = () => {
    hapticTap();
    onDone(draft);
  };

  const bg = dark ? "#0B0E1A" : "#FFFFFF";
  const surfaceBg = dark ? "#161929" : "#F8FAFC";
  const borderColor = dark ? "#1E2336" : "#E2E8F0";
  const textPrimary = dark ? "#F1F5F9" : "#1E293B";
  const textMuted = dark ? "#64748B" : "#94A3B8";
  const inputBg = dark ? "#1E2336" : "#F1F5F9";
  const chipActive = "#6366F1";
  const blockRed = "#EF4444";

  const renderApp = ({ item }: { item: AppInfo }) => {
    const isSelected = draft.includes(item.id);
    return (
      <Pressable
        onPress={() => toggle(item.id)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 14,
          marginBottom: 8,
          borderRadius: 16,
          backgroundColor: isSelected ? (dark ? "#3A1220" : "#FEF2F2") : surfaceBg,
          borderWidth: 1.5,
          borderColor: isSelected ? blockRed : borderColor,
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isSelected }}
        accessibilityLabel={item.name}
      >
        <Text style={{ fontSize: 26, marginEnd: 14 }}>{item.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: "600", color: textPrimary }}>
            {item.name}
          </Text>
          <Text
            style={{
              fontSize: 12,
              color: textMuted,
              textTransform: "capitalize",
              marginTop: 2,
            }}
          >
            {item.category}
          </Text>
        </View>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: isSelected ? blockRed : (dark ? "#1E2336" : "#E2E8F0"),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isSelected && <Ionicons name="close" size={14} color="#FFF" />}
        </View>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      {/* Backdrop */}
      <Pressable
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }}
        onPress={onDismiss}
      />

      {/* Sheet */}
      <View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: bg,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          maxHeight: "88%",
          paddingBottom: insets.bottom + 12,
          // shadow
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: -8 },
          elevation: 20,
        }}
      >
        {/* Drag handle */}
        <View style={{ alignItems: "center", paddingTop: 12, paddingBottom: 4 }}>
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: dark ? "#2D3555" : "#CBD5E1",
            }}
          />
        </View>

        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 20,
            paddingVertical: 14,
          }}
        >
          <View>
            <Text style={{ fontSize: 18, fontWeight: "700", color: textPrimary }}>
              Choose Blocked Apps
            </Text>
            <Text style={{ fontSize: 13, color: textMuted, marginTop: 2 }}>
              These apps will be completely blocked during focus
            </Text>
          </View>
          <Pressable onPress={onDismiss} hitSlop={12}>
            <Ionicons
              name="close-circle"
              size={28}
              color={dark ? "#475569" : "#CBD5E1"}
            />
          </Pressable>
        </View>

        {/* Search */}
        <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: inputBg,
              borderRadius: 14,
              paddingHorizontal: 14,
              borderWidth: 1,
              borderColor: borderColor,
            }}
          >
            <Ionicons name="search" size={16} color={textMuted} style={{ marginEnd: 8 }} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search apps…"
              placeholderTextColor={textMuted}
              style={{
                flex: 1,
                paddingVertical: Platform.OS === "ios" ? 12 : 9,
                fontSize: 15,
                color: textPrimary,
              }}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={textMuted} />
              </Pressable>
            )}
          </View>
        </View>

        {/* Category chips (hidden when the real installed list has no categories) */}
        {categories.length > 0 && (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={categories}
          keyExtractor={(item) => item}
          contentContainerStyle={{
            paddingHorizontal: 20,
            gap: 8,
            marginBottom: 12,
          }}
          renderItem={({ item }) => {
            const active = filter === item;
            return (
              <Pressable
                onPress={() => {
                  hapticTap();
                  setFilter(item);
                }}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 20,
                  backgroundColor: active ? chipActive : inputBg,
                  borderWidth: 1,
                  borderColor: active ? chipActive : borderColor,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: active ? "#FFF" : textMuted,
                    textTransform: "capitalize",
                  }}
                >
                  {item}
                </Text>
              </Pressable>
            );
          }}
        />
        )}

        {/* Select-all row */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 20,
            marginBottom: 8,
          }}
        >
          <Text style={{ fontSize: 13, color: textMuted }}>
            {filtered.length} app{filtered.length !== 1 ? "s" : ""}
            {filter !== ALL ? ` in ${filter}` : ""}
          </Text>
          <Pressable onPress={selectAll} hitSlop={8}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: chipActive }}>
              {filtered.every((a) => draft.includes(a.id)) ? "Deselect all" : "Select all"}
            </Text>
          </Pressable>
        </View>

        {/* App list */}
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderApp}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Text style={{ fontSize: 32, marginBottom: 8 }}>🔍</Text>
              <Text style={{ fontSize: 15, color: textMuted }}>No apps found</Text>
            </View>
          }
        />

        {/* Done button */}
        <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          <Pressable
            onPress={handleDone}
            style={{
              backgroundColor: draft.length === 0 ? chipActive : blockRed,
              borderRadius: 18,
              paddingVertical: 16,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#FFF", fontSize: 16, fontWeight: "700" }}>
              {draft.length === 0
                ? "No blocked apps — save"
                : `Block ${draft.length} app${draft.length !== 1 ? "s" : ""} during focus`}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
