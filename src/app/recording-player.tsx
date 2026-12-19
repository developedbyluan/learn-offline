import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";

// Plays one shadowing recording, opened from "My recordings". Port of the iOS app's
// RecordingPlayer: titled with the recording's date, with a Done button, and it starts
// playing at once.
export default function RecordingPlayerScreen() {
  const { uri, title } = useLocalSearchParams<{ uri: string; title?: string }>();
  const player = useVideoPlayer(uri ?? null, (p) => {
    p.loop = false;
    p.play();
  });

  // Leaving the screen stops it.
  useEffect(() => () => player.pause(), [player]);

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: title ?? "",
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
      <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000000",
  },
  video: {
    flex: 1,
  },
  done: {
    fontSize: 17,
    fontWeight: "600",
    color: "#0A84FF",
  },
  pressed: {
    opacity: 0.6,
  },
});
