import React from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { hapticTap } from "../../lib/haptics";

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

interface Props {
  request: ConfirmRequest | null;
  onDismiss: () => void;
}

/**
 * In-app confirmation dialog. Replaces window.confirm / Alert.alert so it
 * behaves identically on web, Android and iOS (and inside the preview).
 */
export function ConfirmDialog({ request, onDismiss }: Props) {
  const { t } = useTranslation();
  const open = request !== null;

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <Pressable
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.5)",
          alignItems: "center",
          justifyContent: "center",
          padding: 28,
        }}
        onPress={onDismiss}
      >
        {/* stop propagation so taps inside the card don't dismiss */}
        <Pressable
          onPress={() => {}}
          className="w-full max-w-[360px] rounded-3xl bg-card-light p-6 dark:bg-card-dark"
          style={{
            shadowColor: "#000",
            shadowOpacity: 0.25,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
            elevation: 24,
          }}
        >
          <Text className="text-[17px] font-bold text-ink dark:text-ink-invert">
            {request?.title}
          </Text>
          <Text className="mt-2 text-[14px] leading-5 text-ink-soft dark:text-ink-softDark">
            {request?.message}
          </Text>

          <View className="mt-6 flex-row justify-end gap-2">
            <Pressable
              className="rounded-xl px-4 py-2.5"
              onPress={() => {
                hapticTap();
                onDismiss();
              }}
              accessibilityRole="button"
            >
              <Text className="text-[14px] font-semibold text-ink-faint dark:text-ink-faintDark">
                {t("common.cancel")}
              </Text>
            </Pressable>
            <Pressable
              className={`rounded-xl px-4 py-2.5 ${
                request?.destructive ? "bg-danger" : "bg-primary"
              }`}
              onPress={() => {
                hapticTap();
                const fn = request?.onConfirm;
                onDismiss();
                fn?.();
              }}
              accessibilityRole="button"
            >
              <Text className="text-[14px] font-semibold text-white">
                {request?.confirmLabel ?? t("common.ok")}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
