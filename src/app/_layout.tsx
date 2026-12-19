import { ClerkProvider } from "@clerk/expo";
import { resourceCache } from "@clerk/expo/resource-cache";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DialogHost } from "@/components/feedback/ConfirmDialog";
import { ToastHost } from "@/components/feedback/Toast";
import { startReminders, syncReminders } from "@/notifications/reminders";
import { onPermissionGranted, startPermissionWatch } from "@/notifications/permission";
import { cleanUpRemovedNotifications } from "@/notifications/removedFeatures";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

if (!publishableKey) {
  throw new Error("Add your clerk publishable key to your .env file");
}

export default function RootLayout() {
  // Keeps the daily practice reminders in line with the settings.
  useEffect(() => {
    startPermissionWatch();
    startReminders();
    cleanUpRemovedNotifications();
    // Notifications allowed again (e.g. in Android settings): set the reminders up again.
    return onPermissionGranted(() => {
      void syncReminders();
    });
  }, []);

  return (
    // Needed for swipe gestures, e.g. swipe to delete a listening session.
    <GestureHandlerRootView style={styles.root}>
      <ClerkProvider
        publishableKey={publishableKey}
        tokenCache={tokenCache}
        // Experimental: saves Clerk's session data on the device so a signed-in
        // user can open the app with no internet connection.
        __experimental_resourceCache={resourceCache}
      >
        {/* A stack (instead of a plain Slot) so the player can open as a modal sheet over the tabs. */}
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen
            name="player"
            options={{ presentation: "modal", animation: "slide_from_bottom" }}
          />
          {/* Clerk's profile screen, opened from Settings → Account. */}
          <Stack.Screen
            name="account"
            options={{ presentation: "modal", animation: "slide_from_bottom" }}
          />
          {/* This lesson's shadowing recordings, opened from the player's Recordings button. */}
          <Stack.Screen
            name="recordings/[mediaId]"
            options={{
              presentation: "modal",
              animation: "slide_from_bottom",
              headerShown: true,
              title: "My recordings",
            }}
          />
          {/* Plays one recording, opened from "My recordings". */}
          <Stack.Screen
            name="recording-player"
            options={{ presentation: "modal", animation: "slide_from_bottom", headerShown: true }}
          />
          {/* One lesson's listening sessions, opened from the Sessions tab. */}
          <Stack.Screen
            name="sessions/[mediaId]"
            options={{ headerShown: true, title: "Sessions", headerBackTitle: "Back" }}
          />
        </Stack>
        {/* In-app messages, usable from any screen: showToast() and confirm(). */}
        <ToastHost />
        <DialogHost />
      </ClerkProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
