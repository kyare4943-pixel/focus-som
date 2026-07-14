import React from "react";
import { Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

interface BarChartProps {
  data: { label: string; value: number }[];
  height?: number;
  /** highlight index (e.g. today) */
  activeIndex?: number;
  formatValue?: (value: number) => string;
}

/** Minimal, elegant bar chart (pure SVG, no chart lib). */
export function BarChart({
  data,
  height = 160,
  activeIndex,
  formatValue = (v) => `${v}`,
}: BarChartProps) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const barAreaHeight = height - 8;

  return (
    <View>
      <View className="flex-row items-end" style={{ height }}>
        {data.map((d, i) => {
          const barHeight = Math.max(6, (d.value / max) * barAreaHeight);
          const active = i === activeIndex;
          return (
            <View key={`${d.label}-${i}`} className="flex-1 items-center justify-end">
              {active && d.value > 0 ? (
                <Text className="mb-1 text-[10px] font-bold text-primary">
                  {formatValue(d.value)}
                </Text>
              ) : null}
              <Svg width="70%" height={barHeight}>
                <Defs>
                  <LinearGradient id={`bar-${i}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={active ? "#6366F1" : "#818CF8"} stopOpacity={active ? 1 : 0.45} />
                    <Stop offset="1" stopColor={active ? "#8B5CF6" : "#818CF8"} stopOpacity={active ? 0.9 : 0.25} />
                  </LinearGradient>
                </Defs>
                <Rect
                  x="0"
                  y="0"
                  width="100%"
                  height={barHeight}
                  rx={6}
                  fill={`url(#bar-${i})`}
                />
              </Svg>
            </View>
          );
        })}
      </View>
      <View className="mt-2 flex-row">
        {data.map((d, i) => (
          <Text
            key={`${d.label}-label-${i}`}
            className={`flex-1 text-center text-[10px] font-medium ${
              i === activeIndex
                ? "text-primary"
                : "text-ink-faint dark:text-ink-faintDark"
            }`}
            numberOfLines={1}
          >
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
