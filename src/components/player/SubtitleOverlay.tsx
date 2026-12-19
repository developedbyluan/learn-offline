import { StyleSheet, Text, View } from "react-native";
import type { TranscriptLine } from "@/data/media";
import {
  activeLineIndex,
  badgeFor,
  HiddenAnswer,
  isAnswerHidden,
  QABadge,
  speakerLabel,
} from "@/components/Transcript";
import { lineEnd } from "@/hooks/usePlayRange";

// Not fully opaque: the blur fallback draws it as a text shadow, which needs some transparency.
const HIDDEN_COLOR = "rgba(255, 255, 255, 0.9)";

type Props = {
  lines: TranscriptLine[];
  currentTime: number;
  duration: number;
  // From the shared Aa setting.
  fontSize: number;
  lineHeight: number;
};

// The line being spoken, drawn over fullscreen video like a subtitle, with its speaker:
// a Q or A badge for questions and answers, or a label such as "Narrator:" above the line.
// Nothing shows between lines. Answers stay blurred until they're spoken.
export default function SubtitleOverlay({
  lines,
  currentTime,
  duration,
  fontSize,
  lineHeight,
}: Props) {
  const index = activeLineIndex(lines, currentTime);
  if (index < 0 || currentTime >= lineEnd(lines, index, duration)) return null;

  const line = lines[index];
  const text = line.target.trim();
  if (!text) return null;
  const hidden = isAnswerHidden(line, currentTime);
  const badge = badgeFor(line.speaker);
  // Unlike the transcript list, the label shows on every line: one line is on screen at a time.
  const label = speakerLabel(line.speaker);

  return (
    <View style={styles.box} pointerEvents="none" accessibilityLiveRegion="polite">
      {label && <Text style={[styles.label, { fontSize: Math.round(fontSize * 0.75) }]}>{label}</Text>}
      <View style={styles.row}>
        {badge && <QABadge kind={badge} fontSize={fontSize} lineHeight={lineHeight} />}
        <View style={styles.textBox}>
          {hidden ? (
            <View accessible accessibilityLabel="Hidden answer">
              <HiddenAnswer
                text={text}
                fontSize={fontSize}
                lineHeight={lineHeight}
                color={HIDDEN_COLOR}
              />
            </View>
          ) : (
            <Text style={[styles.text, { fontSize, lineHeight }]}>{text}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignSelf: "center",
    maxWidth: "80%",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    gap: 4,
    overflow: "hidden",
  },
  label: {
    fontWeight: "600",
    color: "#C7C7CC",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  textBox: {
    flexShrink: 1,
  },
  text: {
    color: "#FFFFFF",
    fontWeight: "500",
  },
});
