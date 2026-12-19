import { memo, useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { CameraView } from "expo-camera";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { formatTime } from "@/components/SeekBar";
import {
  nearestCorner,
  setSelfieCollapsed,
  setSelfieCorner,
  useSelfieSettings,
  type SelfieCorner,
} from "@/data/selfiePreviewSettings";

// Sizes and insets from the iOS app's FloatingSelfie.
const EXPANDED = { width: 112, height: 150 };
const COLLAPSED = { width: 86, height: 32 };
// Keeps the top corners under the title, and the bottom ones above the seek bar, Play and
// the menu row. Measured from the safe area.
const TOP_INSET = 64;
const BOTTOM_INSET = 244;
const SIDE_INSET = 12;
// A drag starts after moving this far, so a tap stays a tap.
const DRAG_START_DISTANCE = 8;
const MOVE_SPRING = { duration: 300, dampingRatio: 1 };
const SIZE_SPRING = { duration: 250, dampingRatio: 1 };
// Where the camera picture goes while shrunk: off the screen. Android's camera preview
// ignores transparency and rounded clipping, so moving it away is what hides it. Its size
// and props never change, which would restart the camera and end the recording.
const HIDDEN_OFFSET = -10_000;

type Props = {
  cameraRef: RefObject<CameraView | null>;
  // When recording began (ms since epoch); null while the camera is starting.
  since: number | null;
  onCameraReady: () => void;
  onMountError: () => void;
  // The player's safe-area insets; the preview's insets are measured from them.
  safeTop: number;
  safeBottom: number;
};

type Area = { width: number; height: number };

// The top-left point of the preview in a corner of the area.
function cornerOrigin(
  corner: SelfieCorner,
  size: { width: number; height: number },
  area: Area,
  safeTop: number,
  safeBottom: number,
) {
  "worklet";
  const left = corner === "topLeft" || corner === "bottomLeft";
  const top = corner === "topLeft" || corner === "topRight";
  return {
    x: left ? SIDE_INSET : area.width - SIDE_INSET - size.width,
    y: top ? safeTop + TOP_INSET : area.height - safeBottom - BOTTOM_INSET - size.height,
  };
}

// The recording preview, floating over the player. Drag it and it snaps to the nearest
// corner (remembered for next time); tap it to shrink it to a small pill so nothing is
// covered, and tap the pill to bring it back. Recording goes on either way. Port of the
// iOS app's FloatingSelfie / SelfieCorner / SelfiePreview.
// Memoized: its props stay the same while the player re-renders for every time update.
export default memo(SelfiePreview);

function SelfiePreview({
  cameraRef,
  since,
  onCameraReady,
  onMountError,
  safeTop,
  safeBottom,
}: Props) {
  const { corner, collapsed } = useSelfieSettings();
  const [area, setArea] = useState<Area | null>(null);
  // While growing, the picture comes back once the box is big enough to hold it.
  const [grown, setGrown] = useState(!collapsed);
  const cameraShown = !collapsed && grown;

  const size = collapsed ? COLLAPSED : EXPANDED;
  const origin = area ? cornerOrigin(corner, size, area, safeTop, safeBottom) : null;
  // Plain numbers, so the player's frequent re-renders don't restart the spring.
  const originX = origin?.x ?? null;
  const originY = origin?.y ?? null;

  const x = useSharedValue(originX ?? 0);
  const y = useSharedValue(originY ?? 0);
  const width = useSharedValue(size.width);
  const height = useSharedValue(size.height);
  const dragStart = useSharedValue({ x: 0, y: 0 });
  const placed = useSharedValue(false);

  // Leaving the screen ends the recording; the file is still saved.
  useLayoutEffect(() => {
    const camera = cameraRef;
    return () => camera.current?.stopRecording();
  }, [cameraRef]);

  // Spring to the corner whenever it, the size or the area changes. The first placement
  // jumps there.
  useEffect(() => {
    if (originX === null || originY === null) return;
    if (!placed.get()) {
      x.set(originX);
      y.set(originY);
      placed.set(true);
    } else {
      x.set(withSpring(originX, MOVE_SPRING));
      y.set(withSpring(originY, MOVE_SPRING));
    }
  }, [originX, originY, x, y, placed]);

  useEffect(() => {
    width.set(withSpring(size.width, SIZE_SPRING));
    height.set(
      withSpring(size.height, SIZE_SPRING, (finished) => {
        if (finished && !collapsed) scheduleOnRN(setGrown, true);
      }),
    );
  }, [collapsed, size.width, size.height, width, height]);

  // Shrinking hides the picture at once (collapsed); growing waits for the box (grown).
  const toggleCollapsed = () => {
    if (collapsed) setGrown(false);
    setSelfieCollapsed(!collapsed);
  };

  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setArea((previous) => (previous?.width === w && previous.height === h ? previous : { width: w, height: h }));
  };

  const drag = Gesture.Pan()
    .minDistance(DRAG_START_DISTANCE)
    .onStart(() => {
      dragStart.set({ x: x.get(), y: y.get() });
    })
    .onUpdate((event) => {
      const start = dragStart.get();
      x.set(start.x + event.translationX);
      y.set(start.y + event.translationY);
    })
    .onEnd(() => {
      if (!area) return;
      const centerX = x.get() + width.get() / 2;
      const centerY = y.get() + height.get() / 2;
      const next = nearestCorner(centerX, centerY, area.width, area.height);
      // Spring there now (the corner may not change), and remember it.
      const target = cornerOrigin(next, size, area, safeTop, safeBottom);
      x.set(withSpring(target.x, MOVE_SPRING));
      y.set(withSpring(target.y, MOVE_SPRING));
      scheduleOnRN(setSelfieCorner, next);
    });
  const tap = Gesture.Tap().onEnd(() => {
    scheduleOnRN(toggleCollapsed);
  });
  const gesture = Gesture.Exclusive(drag, tap);

  const boxStyle = useAnimatedStyle(() => ({
    width: width.get(),
    height: height.get(),
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={onLayout}>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[styles.box, collapsed ? styles.pill : styles.expanded, boxStyle, !area && styles.unplaced]}
          accessible
          accessibilityRole="button"
          accessibilityLabel={
            collapsed ? "Recording, camera preview hidden" : "Recording, camera preview"
          }
          accessibilityHint={collapsed ? "Shows the camera preview" : "Hides the camera preview"}
          accessibilityActions={[
            { name: "activate" },
            { name: "topLeft", label: "Move to top left" },
            { name: "topRight", label: "Move to top right" },
            { name: "bottomLeft", label: "Move to bottom left" },
            { name: "bottomRight", label: "Move to bottom right" },
          ]}
          onAccessibilityAction={(event) => {
            const action = event.nativeEvent.actionName;
            if (action === "activate") toggleCollapsed();
            else setSelfieCorner(action as SelfieCorner);
          }}
        >
          <View
            style={[styles.camera, !cameraShown && styles.cameraHidden]}
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
          >
            <Camera cameraRef={cameraRef} onCameraReady={onCameraReady} onMountError={onMountError} />
          </View>
          {/* Above the camera picture, which ignores the box's own border and corners. */}
          <View
            style={[styles.frame, collapsed ? styles.pillFrame : styles.expandedFrame]}
            pointerEvents="none"
          />
          <View
            style={[styles.timer, collapsed ? styles.timerInPill : styles.timerOnCamera]}
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
          >
            <View style={styles.dot} />
            {since !== null && <Elapsed since={since} />}
          </View>
        </Animated.View>
      </GestureDetector>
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
    position: "absolute",
    left: 0,
    top: 0,
    overflow: "hidden",
  },
  // Hidden until the player's size is known, so it never flashes in the wrong place.
  unplaced: {
    opacity: 0,
  },
  expanded: {
    borderRadius: 14,
    backgroundColor: "#000000",
    elevation: 6,
  },
  pill: {
    borderRadius: COLLAPSED.height / 2,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    elevation: 4,
  },
  // Always the full size, whatever the box's size, so the camera's layout never changes.
  camera: {
    position: "absolute",
    left: 0,
    top: 0,
    width: EXPANDED.width,
    height: EXPANDED.height,
  },
  cameraHidden: {
    transform: [{ translateX: HIDDEN_OFFSET }],
  },
  frame: {
    position: "absolute",
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
  },
  expandedFrame: {
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.8)",
  },
  pillFrame: {
    borderRadius: COLLAPSED.height / 2,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.8)",
  },
  timer: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  timerOnCamera: {
    bottom: 6,
    alignSelf: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  timerInPill: {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: "center",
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
