import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { TranscriptLine } from "@/data/media";
import type { PlayRange } from "@/hooks/usePlayRange";

type TranscriptProps = {
  lines: TranscriptLine[];
  currentTime: number; // seconds
  onSeek: (seconds: number) => void;
  fontSize: number;
  lineHeight: number;
  // The repeat range, if any: its lines get a blue bar.
  range?: PlayRange | null;
  // Long-pressing a line (while a range is on) adds it to the range.
  onLineLongPress?: (index: number) => void;
};

// After the user scrolls by hand, wait this long before following the audio again.
const MANUAL_SCROLL_PAUSE_MS = 4000;
// Keep the current line about this far down the visible list, like the iOS app
// (scrollTo with anchor y = 1/3), so earlier lines show above it.
const SCROLL_ANCHOR = 1 / 3;

// The line being spoken: the last one that has started. Between lines, the previous
// line stays highlighted. -1 before the first line starts.
export function activeLineIndex(lines: TranscriptLine[], currentTime: number) {
  let index = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].start <= currentTime) index = i;
    else break;
  }
  return index;
}

// An answer line is readable only while it's playing (start <= time < end), so the
// learner can try to answer first. Lines with bad timing (end <= start) stay hidden.
export function isAnswerHidden(line: TranscriptLine, currentTime: number) {
  if (line.speaker !== "answer") return false;
  const playing =
    line.end > line.start && currentTime >= line.start && currentTime < line.end;
  return !playing;
}

// Whether a line overlaps the repeat range. A line with broken timing counts from its start.
export function lineInRange(line: TranscriptLine, range: PlayRange) {
  const end = line.end > line.start ? line.end : line.start;
  return line.start < range.end && end >= range.start;
}

// A speaker label is any text ending in a colon, e.g. "Narrator:".
// "question", "answer" and "" aren't shown.
export function speakerLabel(speaker: string) {
  return speaker.endsWith(":") ? speaker : null;
}

// For each line, whether its speaker label shows: only when it names someone other than
// the last label shown (some lessons repeat "Narrator:" on every line). Lines with no
// speaker ("") continue the same speaker; a question or answer line ends it, so the next
// label shows again. Same as TranscriptView.labelShown in the iOS app.
export function labelShown(lines: TranscriptLine[]): boolean[] {
  let current: string | null = null;
  return lines.map((line) => {
    if (line.speaker === "") return false;
    if (line.speaker === "question" || line.speaker === "answer") {
      current = null;
      return false;
    }
    const label = speakerLabel(line.speaker);
    if (!label) return false;
    const shown = label !== current;
    current = label;
    return shown;
  });
}

export type BadgeKind = "Q" | "A";

export function badgeFor(speaker: string): BadgeKind | null {
  return speaker === "question" ? "Q" : speaker === "answer" ? "A" : null;
}

// The round Q / A badge, shared with the fullscreen subtitles. It grows with the text: the
// circle is about 1.3× the text size and the letter about 0.7×. Its top margin centres it
// on the first line of text.
export function QABadge({
  kind,
  fontSize,
  lineHeight,
  accessible = true,
}: {
  kind: BadgeKind;
  fontSize: number;
  lineHeight: number;
  // False inside a transcript line, which reads "Question, …" as one item.
  accessible?: boolean;
}) {
  const size = Math.round(fontSize * 1.3);
  return (
    <View
      accessible={accessible}
      accessibilityLabel={accessible ? (kind === "Q" ? "Question" : "Answer") : undefined}
      importantForAccessibility={accessible ? "yes" : "no-hide-descendants"}
      style={[
        styles.badge,
        kind === "Q" ? styles.badgeQuestion : styles.badgeAnswer,
        {
          minWidth: size,
          height: size,
          borderRadius: size / 2,
          marginTop: Math.max(0, Math.round((lineHeight - size) / 2)),
        },
      ]}
    >
      <Text style={[styles.badgeText, { fontSize: Math.round(fontSize * 0.7) }]}>{kind}</Text>
    </View>
  );
}

export default function Transcript({
  lines,
  currentTime,
  onSeek,
  fontSize,
  lineHeight,
  range = null,
  onLineLongPress,
}: TranscriptProps) {
  const scrollRef = useRef<ScrollView>(null);
  const lineLayouts = useRef<{ y: number; height: number }[]>([]);
  const viewHeight = useRef(0);
  const lastManualScroll = useRef(0);
  // The first scroll to the current line (when a lesson opens part-way through) waits
  // until that line and the list have been measured.
  const didInitialScroll = useRef(false);
  const active = activeLineIndex(lines, currentTime);
  const activeRef = useRef(active);
  const showsLabel = useMemo(() => labelShown(lines), [lines]);

  // Puts line `index` about a third of the way down the visible list. False if it
  // hasn't been measured yet.
  const scrollToLine = useCallback((index: number, animated: boolean) => {
    const layout = lineLayouts.current[index];
    if (!layout || viewHeight.current === 0) return false;
    const y = layout.y + layout.height * SCROLL_ANCHOR - viewHeight.current * SCROLL_ANCHOR;
    scrollRef.current?.scrollTo({ y: Math.max(0, y), animated });
    return true;
  }, []);

  const tryInitialScroll = useCallback(() => {
    if (didInitialScroll.current || activeRef.current < 0) return;
    didInitialScroll.current = scrollToLine(activeRef.current, false);
  }, [scrollToLine]);

  const handleLineLayout = useCallback(
    (index: number, y: number, height: number) => {
      lineLayouts.current[index] = { y, height };
      if (index === activeRef.current) tryInitialScroll();
    },
    [tryInitialScroll],
  );

  // Follow the audio, unless the user scrolled recently.
  useEffect(() => {
    activeRef.current = active;
    if (active < 0) return;
    if (Date.now() - lastManualScroll.current < MANUAL_SCROLL_PAUSE_MS) return;
    if (scrollToLine(active, true)) didInitialScroll.current = true;
  }, [active, scrollToLine]);

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={styles.content}
      onLayout={(event) => {
        viewHeight.current = event.nativeEvent.layout.height;
        tryInitialScroll();
      }}
      onScrollBeginDrag={() => {
        lastManualScroll.current = Date.now();
      }}
      onMomentumScrollEnd={() => {
        lastManualScroll.current = Date.now();
      }}
    >
      {lines.map((line, index) => (
        <Line
          key={line.id}
          index={index}
          line={line}
          showsLabel={showsLabel[index]}
          isActive={index === active}
          hidden={isAnswerHidden(line, currentTime)}
          inRange={range !== null && lineInRange(line, range)}
          onSeek={onSeek}
          onLongPress={onLineLongPress}
          onLineLayout={handleLineLayout}
          fontSize={fontSize}
          lineHeight={lineHeight}
        />
      ))}
    </ScrollView>
  );
}

type LineProps = {
  index: number;
  line: TranscriptLine;
  showsLabel: boolean; // the speaker label, unless the same speaker is still talking
  isActive: boolean;
  hidden: boolean; // a blurred answer line
  inRange: boolean; // part of the repeat range
  onSeek: (seconds: number) => void;
  onLongPress?: (index: number) => void;
  onLineLayout: (index: number, y: number, height: number) => void;
  fontSize: number;
  lineHeight: number;
};

// Memoized so only the lines whose highlight changes re-render while the audio plays.
// The callbacks must be stable (useCallback) for this to work.
const Line = memo(function Line({
  index,
  line,
  showsLabel,
  isActive,
  hidden,
  inRange,
  onSeek,
  onLongPress,
  onLineLayout,
  fontSize,
  lineHeight,
}: LineProps) {
  const label = showsLabel ? speakerLabel(line.speaker) : null;
  const badge = badgeFor(line.speaker);
  const text = line.target.trim();
  // Read as one item, like iOS: "Question, What's this?" or "Answer, Hidden answer".
  const spoken = [
    label,
    badge === "Q" ? "Question" : badge === "A" ? "Answer" : null,
    hidden ? "Hidden answer" : text,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Pressable
      onPress={() => onSeek(line.start)}
      onLongPress={onLongPress ? () => onLongPress(index) : undefined}
      onLayout={(event) => {
        const { y, height } = event.nativeEvent.layout;
        onLineLayout(index, y, height);
      }}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint="Plays from this line"
      accessibilityState={onLongPress ? { selected: inRange } : undefined}
      accessibilityActions={
        onLongPress ? [{ name: "longpress", label: "Add to repeat range" }] : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "longpress") onLongPress?.(index);
      }}
      style={({ pressed }) => [styles.line, inRange && styles.lineInRange, pressed && styles.pressed]}
    >
      {label ? <Text style={styles.speaker}>{label}</Text> : null}
      <View style={styles.row}>
        {badge ? (
          <QABadge kind={badge} fontSize={fontSize} lineHeight={lineHeight} accessible={false} />
        ) : null}
        <View style={styles.textBox}>
          {hidden ? (
            <HiddenAnswer text={text} fontSize={fontSize} lineHeight={lineHeight} />
          ) : (
            <Text
              style={[
                styles.text,
                { fontSize, lineHeight },
                isActive && styles.textActive,
              ]}
            >
              {text}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
});

// Android 12+ (API 31) has a real Gaussian blur filter (RenderEffect). It does nothing
// on iOS or older Android, where the answer would be readable, so a soft text shadow
// stands in for it there.
const CAN_FILTER_BLUR = Platform.OS === "android" && Number(Platform.Version) >= 31;

// A hidden answer: the normal text, blurred so it can't be read. It's the same Text with
// the same size, so the line doesn't move when revealed. The radii scale with the size.
export function HiddenAnswer({
  text,
  fontSize,
  lineHeight,
  color,
}: {
  text: string;
  fontSize: number;
  lineHeight: number;
  color?: string; // the blurred text's color; gray by default
}) {
  return (
    <View
      style={[
        styles.blurBox,
        CAN_FILTER_BLUR && { filter: [{ blur: Math.round(fontSize * 0.4) }] },
      ]}
    >
      <Text
        style={[
          styles.text,
          { fontSize, lineHeight },
          color ? { color } : null,
          !CAN_FILTER_BLUR && [
            styles.shadowBlur,
            { textShadowRadius: Math.round(fontSize * 0.6) },
            color ? { textShadowColor: color } : null,
          ],
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 8,
    paddingBottom: 48,
  },
  line: {
    marginBottom: 20,
  },
  // Lines in the repeat range are indented, with a blue line in the gap. It must stay inside
  // the ScrollView: anything outside its edges (e.g. a negative margin) is clipped on Android.
  lineInRange: {
    borderLeftWidth: 3,
    borderLeftColor: "#0A84FF",
    paddingLeft: 16,
  },
  pressed: {
    opacity: 0.6,
  },
  speaker: {
    fontSize: 17,
    fontWeight: "600",
    color: "#8E8E93",
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  textBox: {
    flex: 1,
  },
  badge: {
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeQuestion: {
    backgroundColor: "#0A84FF",
  },
  badgeAnswer: {
    backgroundColor: "#34C759",
  },
  badgeText: {
    fontWeight: "700",
    color: "#FFFFFF",
  },
  text: {
    color: "#A1A1A6",
  },
  textActive: {
    color: "#000000",
  },
  // Padding gives the blur room to spread instead of being cut off at the edges; the
  // negative margin cancels it so the line keeps its size and position.
  blurBox: {
    padding: 12,
    margin: -12,
  },
  // Transparent glyphs with a soft shadow. The shadow color must not be opaque: on
  // Android, Paint.setShadowLayer then uses the shadow's own alpha, not the text's (zero).
  shadowBlur: {
    color: "transparent",
    textShadowColor: "rgba(142, 142, 147, 0.9)",
    textShadowOffset: { width: 0, height: 0 },
  },
});
