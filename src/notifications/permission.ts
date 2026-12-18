import { useSyncExternalStore } from "react";
import { AppState, Linking } from "react-native";
import * as Notifications from "expo-notifications";
import { confirm } from "@/components/feedback/ConfirmDialog";
import { showToast } from "@/components/feedback/Toast";
import { requestReminderPermission } from "@/notifications/reminders";

// The app's notification permission, shared by every screen that shows a notification
// setting, so a switch is "on" only when its notifications can actually arrive.
// See docs/settings-notifications.md.

export type NotificationPermission = { granted: boolean; canAskAgain: boolean };

let current: NotificationPermission | null = null;
const listeners = new Set<() => void>();
// Called when permission goes from not granted to granted (e.g. allowed in Android
// settings), so reminders and push can be set up again.
const grantedListeners = new Set<() => void>();

function set(next: NotificationPermission) {
  const previous = current;
  if (previous?.granted === next.granted && previous.canAskAgain === next.canAskAgain) return;
  current = next;
  listeners.forEach((listener) => listener());
  // Only a real change: the first check at startup is handled by each feature's own start.
  if (next.granted && previous !== null && !previous.granted) {
    grantedListeners.forEach((listener) => listener());
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Null until the first check.
export function useNotificationPermission(): NotificationPermission | null {
  return useSyncExternalStore(subscribe, () => current);
}

export function getNotificationPermission(): NotificationPermission | null {
  return current;
}

export async function refreshPermission(): Promise<NotificationPermission | null> {
  try {
    const status = await Notifications.getPermissionsAsync();
    set({ granted: status.granted, canAskAgain: status.canAskAgain });
  } catch (err) {
    console.warn("Couldn't check notification permission", err);
  }
  return current;
}

export function onPermissionGranted(listener: () => void) {
  grantedListeners.add(listener);
  return () => {
    grantedListeners.delete(listener);
  };
}

// Asks the system (if it still can) and updates the shared state.
export async function requestNotificationPermission() {
  const result = await requestReminderPermission();
  await refreshPermission();
  return result;
}

// The "turn something on" flow shared by Settings and the Pinned card: asks for permission,
// and if Android won't ask again, offers the phone's settings. `purpose` finishes the
// sentences, e.g. "get daily reminders".
export async function askToTurnOn(purpose: string): Promise<boolean> {
  try {
    const result = await requestNotificationPermission();
    if (result === "granted") return true;
    if (result === "denied") {
      showToast(`Allow notifications to ${purpose}.`);
      return false;
    }
    const openSettings = await confirm({
      title: "Notifications are off for this app",
      message: `To ${purpose}, allow notifications in your phone's settings.`,
      confirmText: "Open settings",
    });
    if (openSettings) void Linking.openSettings();
    return false;
  } catch (err) {
    console.warn("Couldn't ask for notification permission", err);
    showToast("Couldn't turn on notifications. Please try again.");
    return false;
  }
}

let started = false;

// Called once at startup: first check, and again whenever the app comes back to the front
// (the user may have changed it in Android settings).
export function startPermissionWatch() {
  if (started) return;
  started = true;
  void refreshPermission();
  AppState.addEventListener("change", (status) => {
    if (status === "active") void refreshPermission();
  });
}
