import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import Icon from "@/components/Icon";
import { showToast } from "@/components/feedback/Toast";
import {
  ATTENDING_REPLY,
  bodyLines,
  formatPinnedRange,
  isHappeningNow,
  rolesLabel,
  type PinnedMessage,
} from "@/data/pinnedMessages";

// Opens a link with the phone (e.g. the Zoom app or the browser). canOpenURL isn't used:
// on Android 11+ it says no for apps not listed in <queries>.
function openLink(url: string) {
  let valid = true;
  try {
    new URL(url); // Throws for a malformed URL.
  } catch {
    valid = false;
  }
  if (!valid) {
    showToast("Couldn't open this link.");
    return;
  }
  Linking.openURL(url).catch((err: unknown) => {
    console.warn("Couldn't open link", err);
    showToast("Couldn't open this link.");
  });
}


type Props = {
  message: PinnedMessage;
  now: number;
  // Whether the user has answered "I'll be there!", and whether a request is running.
  replied: boolean;
  busy: boolean;
  onToggleReply: () => void;
  // Whether the user's role is in allowed_roles, and whether the role is known at all.
  joinable: boolean;
  roleKnown: boolean;
};

// One pinned message. Its links show only once the user has said "I'll be there!"
// (see docs/pinned-messages.md).
export default function PinnedCard({
  message,
  now,
  replied,
  busy,
  onToggleReply,
  joinable,
  roleKnown,
}: Props) {
  const range = message.pinnedRange;
  const live = range !== null && isHappeningNow(range, now);

  return (
    <View style={styles.card}>
      {range && (
        <View style={styles.whenRow}>
          {live && (
            <View style={styles.nowTag}>
              <Text style={styles.nowText}>Now</Text>
            </View>
          )}
          <Text style={styles.when}>{formatPinnedRange(range, now)}</Text>
        </View>
      )}
      {bodyLines(message.body).map((line, index) =>
        line.heading ? (
          <Text
            key={index}
            style={[styles.heading, line.level >= 3 && styles.headingSmall]}
            accessibilityRole="header"
          >
            {line.text}
          </Text>
        ) : (
          <Text key={index} style={styles.text}>
            {line.text}
          </Text>
        ),
      )}
      {message.displayName ? <Text style={styles.author}>{message.displayName}</Text> : null}
      {range && roleKnown && !joinable && <RolesNote roles={message.allowedRoles} />}
      {range && joinable && (
        <Pressable
          onPress={onToggleReply}
          disabled={busy}
          accessibilityRole="switch"
          accessibilityLabel={ATTENDING_REPLY}
          accessibilityHint={replied ? "Removes your reply" : "Sends a reply"}
          accessibilityState={{ checked: replied, busy, disabled: busy }}
          style={({ pressed }) => [
            styles.reply,
            replied ? styles.replyOn : styles.replyOff,
            pressed && styles.pressed,
          ]}
        >
          {busy ? (
            <ActivityIndicator color={replied ? "#FFFFFF" : "#0A84FF"} />
          ) : (
            <Text style={[styles.replyText, replied && styles.replyTextOn]}>
              {replied ? `✓ ${ATTENDING_REPLY}` : ATTENDING_REPLY}
            </Text>
          )}
        </Pressable>
      )}
      {range && joinable && replied && message.links.length > 0 && (
        <View style={styles.linksRow}>
          {message.links.map((link) => (
            // A full-width button like "I'll be there!", a copy button next to it, and the
            // link's note (e.g. "at 20:30") under them.
            <View key={link.id} style={styles.link}>
              <View style={styles.linkRow}>
                <Pressable
                  onPress={() => openLink(link.url)}
                  accessibilityRole="link"
                  accessibilityLabel={link.note ? `${link.text}, ${link.note}` : link.text}
                  accessibilityHint="Opens the link"
                  style={({ pressed }) => [styles.linkButton, pressed && styles.pressed]}
                >
                  <Text style={styles.linkText} numberOfLines={1}>
                    {link.text}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void copyLink(link.url)}
                  accessibilityRole="button"
                  accessibilityLabel={`Copy link: ${link.text}`}
                  style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
                >
                  <Icon name="copy" size={22} color="#0A84FF" />
                </Pressable>
              </View>
              {link.note ? (
                // Already read as part of the button's label.
                <Text style={styles.linkNote} importantForAccessibility="no">
                  {link.note}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// For users whose role can't reply, in place of the "I'll be there!" button.
function RolesNote({ roles }: { roles: string[] }) {
  const label = rolesLabel(roles);
  return <Text style={styles.rolesNote}>{label ? `For ${label} members` : "Not open for replies"}</Text>;
}

// Copies a link's URL, e.g. to paste into Zoom on a computer.
async function copyLink(url: string) {
  try {
    await Clipboard.setStringAsync(url);
    showToast("Link copied");
  } catch (err) {
    console.warn("Couldn't copy link", err);
    showToast("Couldn't copy the link.");
  }
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#F2F2F7",
    gap: 6,
  },
  whenRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  when: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0A84FF",
  },
  nowTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: "#34C759",
  },
  nowText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  heading: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    color: "#000000",
  },
  headingSmall: {
    fontSize: 17,
    lineHeight: 22,
  },
  text: {
    fontSize: 16,
    lineHeight: 22,
    color: "#1C1C1E",
  },
  author: {
    marginTop: 4,
    fontSize: 13,
    color: "#6C6C70",
  },
  // "I'll be there!": outlined blue until the user replies, then filled green.
  reply: {
    marginTop: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  replyOff: {
    borderColor: "#0A84FF",
    backgroundColor: "#FFFFFF",
  },
  replyOn: {
    borderColor: "#34C759",
    backgroundColor: "#34C759",
  },
  replyText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0A84FF",
  },
  replyTextOn: {
    color: "#FFFFFF",
  },
  rolesNote: {
    marginTop: 4,
    fontSize: 13,
    color: "#6C6C70",
  },
  linksRow: {
    marginTop: 4,
    gap: 12,
  },
  link: {
    gap: 4,
  },
  linkRow: {
    flexDirection: "row",
    gap: 8,
  },
  // Same shape as the "I'll be there!" button, filled blue.
  linkButton: {
    flex: 1,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#0A84FF",
    alignItems: "center",
    justifyContent: "center",
  },
  linkText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  copyButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#0A84FF",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  linkNote: {
    fontSize: 13,
    color: "#6C6C70",
    textAlign: "center",
  },
  pressed: {
    opacity: 0.6,
  },
});
