import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Icon, { type IconName } from "@/components/Icon";

// A friendly "nothing here" message: an icon, a title and a line of help, centred. Port of
// the iOS app's EmptyState. It scrolls when it doesn't fit (very large text).
export default function EmptyState({
  title,
  icon,
  message,
  children,
}: {
  title: string;
  icon: IconName;
  message: string;
  // Optional buttons under the message.
  children?: ReactNode;
}) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Icon name={icon} size={44} color="#8E8E93" />
      <View style={styles.texts}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.message}>{message}</Text>
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  texts: {
    gap: 6,
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#000000",
    textAlign: "center",
  },
  message: {
    fontSize: 17,
    lineHeight: 22,
    color: "#6C6C70",
    textAlign: "center",
  },
  actions: {
    marginTop: 8,
  },
});
