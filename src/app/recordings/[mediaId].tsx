import { useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { shareAsync } from "expo-sharing";
import EmptyState from "@/components/EmptyState";
import Icon from "@/components/Icon";
import { confirm } from "@/components/feedback/ConfirmDialog";
import { showToast } from "@/components/feedback/Toast";
import { formatTime } from "@/components/SeekBar";
import { deleteRecording, useRecordings, type ShadowRecording } from "@/data/shadowRecordings";
import { videoDuration } from "@/native/videoInfo";

// "My recordings": this lesson's shadowing recordings, newest first. Watch, save to
// Photos, share, delete. Port of the iOS app's RecordingsSheet. Opened from the player's
// Recordings button.
export default function RecordingsScreen() {
  const params = useLocalSearchParams<{ mediaId: string }>();
  const mediaId = Number(params.mediaId);
  const recordings = useRecordings(mediaId);

  async function askToDelete(recording: ShadowRecording) {
    const ok = await confirm({
      title: "Delete this recording?",
      message: "It will be removed from this phone. Copies saved to Photos stay there.",
      confirmText: "Delete",
      cancelText: "Cancel",
      destructive: true,
    });
    if (ok) deleteRecording(recording);
  }

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.back()}
              hitSlop={10}
              accessibilityRole="button"
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Text style={styles.done}>Done</Text>
            </Pressable>
          ),
        }}
      />
      {recordings.length === 0 ? (
        <EmptyState
          title="No recordings yet"
          icon="recordings"
          message="Tap Record in the player to film yourself shadowing this lesson."
        />
      ) : (
        <FlatList
          data={recordings}
          keyExtractor={(recording) => recording.file.uri}
          renderItem={({ item }) => (
            <RecordingRow recording={item} onDelete={() => void askToDelete(item)} />
          )}
          ItemSeparatorComponent={Separator}
          ListFooterComponent={
            <Text style={styles.footer}>
              Recordings stay on this phone. Swipe left to delete one.
            </Text>
          }
        />
      )}
    </View>
  );
}

// "Dec 19, 2026, 3:30 PM", in the phone's language.
function formatRecordingDate(ms: number) {
  const date = new Date(ms);
  const day = date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${day}, ${time}`;
}

// "834 KB", "12.3 MB", like the iOS file-size format (1 MB = 1,000,000 bytes).
function formatSize(bytes: number) {
  if (bytes < 1_000_000) return `${Math.max(0, Math.round(bytes / 1000))} KB`;
  if (bytes < 1_000_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
}

// Date, length and size, with Save to Photos and Share. Swipe left to delete.
function RecordingRow({ recording, onDelete }: { recording: ShadowRecording; onDelete: () => void }) {
  const [duration, setDuration] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const uri = recording.file.uri;
  const date = formatRecordingDate(recording.date);
  const size = formatSize(recording.size);
  const details = duration === null ? size : `${formatTime(duration)} · ${size}`;

  useEffect(() => {
    let cancelled = false;
    void videoDuration(uri).then((seconds) => {
      if (!cancelled) setDuration(seconds);
    });
    return () => {
      cancelled = true;
    };
  }, [uri]);

  function watch() {
    router.push({ pathname: "/recording-player", params: { uri, title: date } });
  }

  async function saveToPhotos() {
    setSaving(true);
    try {
      // Only permission to add: on Android 10 and newer this needs no dialog.
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) {
        showToast("Allow adding to Photos in Settings to save recordings.");
        return;
      }
      await Asset.create(uri);
      showToast("Saved to Photos");
    } catch (err) {
      console.warn("Couldn't save to Photos", err);
      showToast("Couldn't save to Photos. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    try {
      await shareAsync(uri, { mimeType: "video/mp4" });
    } catch (err) {
      console.warn("Couldn't share the recording", err);
    }
  }

  return (
    <Swipeable
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel="Delete"
          style={({ pressed }) => [styles.deleteAction, pressed && styles.pressed]}
        >
          <Icon name="delete" size={22} color="#FFFFFF" />
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
      )}
    >
      <View style={styles.row}>
        <Pressable
          onPress={watch}
          accessibilityRole="button"
          accessibilityLabel={`${date}, ${details}`}
          accessibilityHint="Plays this recording"
          accessibilityActions={[{ name: "delete", label: "Delete" }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === "delete") onDelete();
          }}
          style={({ pressed }) => [styles.watch, pressed && styles.pressed]}
        >
          <Icon name="playCircle" size={34} color="#0A84FF" />
          <View style={styles.rowText}>
            <Text style={styles.date}>{date}</Text>
            <Text style={styles.details}>{details}</Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => void saveToPhotos()}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Save to Photos"
          accessibilityState={{ disabled: saving, busy: saving }}
          style={({ pressed }) => [styles.iconButton, (pressed || saving) && styles.pressed]}
        >
          <Icon name={saving ? "hourglass" : "saveToPhotos"} size={22} color="#0A84FF" />
        </Pressable>
        <Pressable
          onPress={() => void share()}
          accessibilityRole="button"
          accessibilityLabel="Share"
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Icon name="share" size={22} color="#0A84FF" />
        </Pressable>
      </View>
    </Swipeable>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const DELETE_WIDTH = 88;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  done: {
    fontSize: 17,
    fontWeight: "600",
    color: "#0A84FF",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
  },
  watch: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  date: {
    fontSize: 16,
    color: "#000000",
  },
  details: {
    fontSize: 13,
    color: "#6C6C70",
    fontVariant: ["tabular-nums"],
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#C6C6C8",
    marginLeft: 62,
  },
  footer: {
    fontSize: 13,
    lineHeight: 18,
    color: "#6C6C70",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  deleteAction: {
    width: DELETE_WIDTH,
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  pressed: {
    opacity: 0.6,
  },
});
