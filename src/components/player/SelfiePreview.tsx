import { memo, useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CameraView } from "expo-camera";
import { formatTime } from "@/components/SeekBar";

// The same size as the iOS selfie preview.
export const SELFIE_WIDTH = 112;
export const SELFIE_HEIGHT = 150;

type Props = {
  cameraRef: RefObject<CameraView | null>;
  // When recording began (ms since epoch); null while the camera is starting.
  since: number | null;
  onCameraReady: () => void;
  onMountError: () => void;
};

// The small mirrored front-camera picture shown while recording, with a red dot and the
// recording time. Port of the iOS app's SelfiePreview (the movable version comes later).
// The CameraView itself does the recording, so it stays mounted until the file is closed.
export default function SelfiePreview({ cameraRef, since, onCameraReady, onMountError }: Props) {
  // Leaving the screen ends the recording; the file is still saved.
  useLayoutEffect(() => {
    const camera = cameraRef;
    return () => camera.current?.stopRecording();
  }, [cameraRef]);

  return (
    <View
      style={styles.box}
      accessible
      accessibilityLabel="Recording, camera preview"
      importantForAccessibility="yes"
    >
      <Camera cameraRef={cameraRef} onCameraReady={onCameraReady} onMountError={onMountError} />
      <View style={styles.timer} pointerEvents="none">
        <View style={styles.dot} />
        {since !== null && <Elapsed since={since} />}
      </View>
    </View>
  );
}

// Kept apart from the timer, which re-renders every second: changing the camera's props
// while it records would restart it and end the recording.
const Camera = memo(function Camera({
  cameraRef,
  onCameraReady,
  onMountError,
}: Pick<Props, "cameraRef" | "onCameraReady" | "onMountError">) {
  return (
    <CameraView
      ref={cameraRef}
      style={StyleSheet.absoluteFill}
      facing="front"
      mode="video"
      // Mirrored like a mirror, in the preview and in the saved video.
      mirror
      videoQuality="720p"
      animateShutter={false}
      onCameraReady={onCameraReady}
      onMountError={onMountError}
    />
  );
});

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <Text style={styles.time}>{formatTime(Math.max(0, (now - since) / 1000))}</Text>;
}

const styles = StyleSheet.create({
  box: {
    width: SELFIE_WIDTH,
    height: SELFIE_HEIGHT,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#000000",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.8)",
    elevation: 6,
  },
  timer: {
    position: "absolute",
    bottom: 6,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FF3B30",
  },
  time: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
});
