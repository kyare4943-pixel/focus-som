import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

interface ProgressBarProps {
  /** 0..1 */
  progress: number;
  color?: string;
  height?: number;
  className?: string;
}

export function ProgressBar({
  progress,
  color = "#6366F1",
  height = 8,
  className = "",
}: ProgressBarProps) {
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = withTiming(Math.min(1, Math.max(0, progress)), { duration: 500 });
  }, [progress, width]);

  const style = useAnimatedStyle(() => ({
    width: `${width.value * 100}%`,
  }));

  return (
    <View
      className={`overflow-hidden rounded-full bg-line-light dark:bg-line-dark ${className}`}
      style={{ height }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
    >
      <Animated.View
        style={[{ height: "100%", borderRadius: 999, backgroundColor: color }, style]}
      />
    </View>
  );
}
