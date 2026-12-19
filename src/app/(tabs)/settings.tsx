import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useClerk, useUser } from "@clerk/expo";
import { Image } from "expo-image";
import { router } from "expo-router";
import Icon from "@/components/Icon";
import { confirm } from "@/components/feedback/ConfirmDialog";
import { showToast } from "@/components/feedback/Toast";
import {
  DEFAULT_REMINDER_TIME,
  MAX_FIXED_TIMES,
  reminderTimes,
  sameTime,
  updateReminderSettings,
  useReminderSettings,
  type ReminderTime,
} from "@/data/reminderSettings";
import {
  askToTurnOn,
  requestNotificationPermission,
  useNotificationPermission,
} from "@/notifications/permission";
import { globalStyles } from "@/styles/global";

export default function SettingsScreen() {
  return (
    <ScrollView style={globalStyles.container} contentContainerStyle={styles.content}>
      <Text style={globalStyles.title}>Settings</Text>
      <AccountSection />
      <NotificationsSection />
    </ScrollView>
  );
}

// Who's signed in, a way into Clerk's profile screen, and Sign out.
// See docs/settings-account.md.
function AccountSection() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [signingOut, setSigningOut] = useState(false);

  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const name = user?.fullName?.trim() || email || "Your account";
  const subtitle = user?.fullName?.trim() ? email : null;

  async function handleSignOut() {
    const ok = await confirm({
      title: "Sign out?",
      message: "Downloaded lessons stay on this phone.",
      confirmText: "Sign out",
      destructive: true,
    });
    if (!ok) return;
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/");
    } catch (err) {
      console.warn("Couldn't sign out", err);
      showToast("Couldn't sign out. Please try again.");
      setSigningOut(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Account
      </Text>
      <View style={styles.group}>
        <Pressable
          onPress={() => router.push("/account")}
          disabled={!isLoaded || !user}
          accessibilityRole="button"
          accessibilityLabel={
            isLoaded ? ["Account", name, subtitle].filter(Boolean).join(", ") : "Loading account"
          }
          accessibilityHint="Opens your account settings"
          style={({ pressed }) => [styles.row, styles.profileRow, pressed && styles.pressed]}
        >
          {user?.imageUrl ? (
            <Image
              source={{ uri: user.imageUrl }}
              style={styles.avatar}
              contentFit="cover"
              accessible={false}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]} />
          )}
          <View style={styles.profileText}>
            <Text style={styles.profileName} numberOfLines={1}>
              {isLoaded ? name : "Loading…"}
            </Text>
            {isLoaded && subtitle ? (
              <Text style={styles.profileEmail} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Icon name="chevronRight" size={20} color="#8E8E93" />
        </Pressable>
        <Separator />
        <Pressable
          onPress={() => void handleSignOut()}
          disabled={signingOut}
          accessibilityRole="button"
          accessibilityState={{ busy: signingOut, disabled: signingOut }}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          {signingOut ? (
            <ActivityIndicator color="#FF3B30" />
          ) : (
            <Text style={styles.signOutText}>Sign out</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

// "8:00 AM" or "20:00", following the phone's 12/24-hour setting.
function formatTime(time: ReminderTime) {
  const date = new Date();
  date.setHours(time.hour, time.minute, 0, 0);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// Opens Android's clock dialog. Resolves with the chosen time, or null if dismissed.
function pickTime(initial: ReminderTime): Promise<ReminderTime | null> {
  return new Promise((resolve) => {
    const value = new Date();
    value.setHours(initial.hour, initial.minute, 0, 0);
    DateTimePickerAndroid.open({
      value,
      mode: "time",
      onChange: (event, date) => {
        if (event.type === "set" && date) {
          resolve({ hour: date.getHours(), minute: date.getMinutes() });
        } else {
          resolve(null);
        }
      },
    });
  });
}

// The "Notifications are off" notice and the daily practice reminder, like the iOS app's
// NotificationsSection. The switch is on only when reminders can actually arrive: turned
// on here and allowed by the phone. See docs/settings-notifications.md.
function NotificationsSection() {
  const permission = useNotificationPermission();
  // Before the first check, assume allowed so switches don't flicker off.
  const granted = permission?.granted ?? true;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Notifications
      </Text>
      {permission && !permission.granted && <PermissionNotice canAsk={permission.canAskAgain} />}
      <PracticeGroup granted={granted} />
    </View>
  );
}

// Shown while the phone doesn't allow this app's notifications.
function PermissionNotice({ canAsk }: { canAsk: boolean }) {
  const [asking, setAsking] = useState(false);

  async function onPress() {
    if (!canAsk) {
      void Linking.openSettings();
      return;
    }
    setAsking(true);
    try {
      const result = await requestNotificationPermission();
      if (result === "blocked") void Linking.openSettings();
    } catch (err) {
      console.warn("Couldn't ask for notification permission", err);
      showToast("Couldn't turn on notifications. Please try again.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <View style={styles.notice} accessible accessibilityRole="alert">
      <View style={styles.noticeText}>
        <Text style={styles.noticeTitle}>Notifications are off for this app</Text>
        <Text style={styles.noticeBody}>
          {"Practice reminders can't reach you."}
        </Text>
      </View>
      <Pressable
        onPress={() => void onPress()}
        disabled={asking}
        accessibilityRole="button"
        style={({ pressed }) => [styles.noticeButton, pressed && styles.pressed]}
      >
        {asking ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.noticeButtonText}>{canAsk ? "Turn on" : "Open Settings"}</Text>
        )}
      </Pressable>
    </View>
  );
}

function PracticeGroup({ granted }: { granted: boolean }) {
  const settings = useReminderSettings();
  const [asking, setAsking] = useState(false);
  const { fixedTimes, firstOpenTime } = settings;
  // What the user sees: on only when reminders can actually arrive.
  const enabled = settings.enabled && granted;
  const choosingTimes = fixedTimes.length > 0;

  async function toggleReminder(on: boolean) {
    if (!on) {
      updateReminderSettings({ enabled: false });
      return;
    }
    setAsking(true);
    try {
      if (await askToTurnOn("get reminders")) updateReminderSettings({ enabled: true });
    } finally {
      setAsking(false);
    }
  }

  function toggleChooseTimes(on: boolean) {
    // Start the list with the time the reminder uses now.
    updateReminderSettings({ fixedTimes: on ? reminderTimes(settings) : [] });
  }

  async function changeTime(index: number) {
    const picked = await pickTime(fixedTimes[index]);
    if (!picked || sameTime(picked, fixedTimes[index])) return;
    if (fixedTimes.some((time) => sameTime(time, picked))) {
      showToast(`You already have a reminder at ${formatTime(picked)}.`);
      return;
    }
    updateReminderSettings({
      fixedTimes: fixedTimes.map((time, i) => (i === index ? picked : time)),
    });
  }

  // Adds the next free hour after the last time; tap it to change it.
  function addTime() {
    const last = fixedTimes[fixedTimes.length - 1] ?? DEFAULT_REMINDER_TIME;
    for (let step = 1; step <= 24; step++) {
      const next = { hour: (last.hour + step) % 24, minute: last.minute };
      if (!fixedTimes.some((time) => sameTime(time, next))) {
        updateReminderSettings({ fixedTimes: [...fixedTimes, next] });
        return;
      }
    }
  }

  function removeTime(index: number) {
    // Removing the last time switches back to following the habit.
    updateReminderSettings({ fixedTimes: fixedTimes.filter((_, i) => i !== index) });
  }

  return (
    <>
      <View style={styles.group}>
        <SwitchRow
          label="Practice reminder"
          value={enabled}
          disabled={asking}
          onValueChange={toggleReminder}
        />
        {enabled && (
          <>
            <Separator />
            <SwitchRow label="Choose times" value={choosingTimes} onValueChange={toggleChooseTimes} />
            {fixedTimes.map((time, index) => (
              <View key={`${time.hour}:${time.minute}`}>
                <Separator />
                <View style={styles.row}>
                  <Pressable
                    onPress={() => void changeTime(index)}
                    accessibilityRole="button"
                    accessibilityLabel={`Reminder ${index + 1}, ${formatTime(time)}`}
                    accessibilityHint="Changes the time"
                    style={({ pressed }) => [styles.timeButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.rowLabel}>{`Reminder ${index + 1}`}</Text>
                    <View style={styles.timeChip}>
                      <Text style={styles.timeText}>{formatTime(time)}</Text>
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => removeTime(index)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${formatTime(time)}`}
                    hitSlop={8}
                    style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
                  >
                    <Icon name="close" size={20} color="#8E8E93" />
                  </Pressable>
                </View>
              </View>
            ))}
            {choosingTimes && fixedTimes.length < MAX_FIXED_TIMES && (
              <>
                <Separator />
                <Pressable
                  onPress={addTime}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <Icon name="add" size={20} color="#0A84FF" />
                  <Text style={styles.addText}>Add a time</Text>
                </Pressable>
              </>
            )}
          </>
        )}
      </View>
      {enabled && (
        <Text style={styles.footnote}>
          {choosingTimes
            ? fixedTimes.length >= MAX_FIXED_TIMES
              ? `Up to ${MAX_FIXED_TIMES} reminders a day.`
              : "You'll get a reminder every day at these times."
            : firstOpenTime
              ? `Reminds you at ${formatTime(firstOpenTime)}, the time you started a lesson on your last practice day.`
              : `Reminds you at ${formatTime(DEFAULT_REMINDER_TIME)} until you start your first lesson.`}
        </Text>
      )}
    </>
  );
}

// A whole row that flips a switch: tapping the label works too, and TalkBack reads it as
// one switch.
function SwitchRow({
  label,
  value,
  disabled,
  onValueChange,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={[styles.rowText, styles.rowLabel]}>{label}</Text>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={value} disabled={disabled} />
      </View>
    </Pressable>
  );
}

function Separator(): ReactNode {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: {
    gap: 24,
    paddingBottom: 32,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6C6C70",
    textTransform: "uppercase",
    marginLeft: 4,
  },
  group: {
    borderRadius: 12,
    backgroundColor: "#F2F2F7",
    overflow: "hidden",
  },
  row: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 16,
    color: "#000000",
  },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FFF4E5",
  },
  noticeText: {
    flex: 1,
    gap: 2,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#000000",
  },
  noticeBody: {
    fontSize: 13,
    lineHeight: 18,
    color: "#3A3A3C",
  },
  noticeButton: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: "#0A84FF",
    alignItems: "center",
    justifyContent: "center",
  },
  noticeButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  timeButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  timeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#E5E5EA",
  },
  timeText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#000000",
  },
  removeButton: {
    padding: 4,
  },
  addText: {
    fontSize: 16,
    color: "#0A84FF",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#C6C6C8",
    marginLeft: 16,
  },
  footnote: {
    fontSize: 13,
    lineHeight: 18,
    color: "#6C6C70",
    marginHorizontal: 4,
  },
  profileRow: {
    minHeight: 64,
    paddingVertical: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarPlaceholder: {
    backgroundColor: "#D1D1D6",
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#000000",
  },
  profileEmail: {
    fontSize: 13,
    color: "#6C6C70",
  },
  signOutText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FF3B30",
  },
  pressed: {
    opacity: 0.6,
  },
});
