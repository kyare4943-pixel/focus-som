import React from "react";
import { View, type ViewProps } from "react-native";

interface CardProps extends ViewProps {
  children: React.ReactNode;
  className?: string;
}

/** Premium surface: soft shadow, generous radius, hairline border. */
export function Card({ children, className = "", style, ...rest }: CardProps) {
  return (
    <View
      className={`rounded-3xl bg-card-light dark:bg-card-dark border border-line-light dark:border-line-dark p-5 shadow-sm ${className}`}
      style={[{
        shadowColor: "#0F172A",
        shadowOpacity: 0.06,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 2,
      }, style]}
      {...rest}
    >
      {children}
    </View>
  );
}
