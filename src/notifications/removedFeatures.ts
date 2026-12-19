import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Notifications from "expo-notifications";

// Event reminders and new-event pushes were removed, like in the iOS app. A phone updated
// from an older version may still have event reminders scheduled, their notification
// channels in Android settings, and their saved settings. This clears them once at
// startup; on a fresh install there's nothing to clear.

const EVENT_REMINDER_PREFIX = "event-reminder-";
const OLD_CHANNELS = ["event-reminders", "new-events"];
const OLD_FILES = ["event-reminder-settings.json", "push-settings.json"];

async function cleanUp() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => request.identifier.startsWith(EVENT_REMINDER_PREFIX))
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
  if (Platform.OS === "android") {
    await Promise.all(OLD_CHANNELS.map((id) => Notifications.deleteNotificationChannelAsync(id)));
  }
  for (const name of OLD_FILES) {
    const file = new File(Paths.document, name);
    if (file.exists) file.delete();
  }
}

// Never rejects.
export function cleanUpRemovedNotifications() {
  void cleanUp().catch((err: unknown) => {
    console.warn("Couldn't clear old event notifications", err);
  });
}
