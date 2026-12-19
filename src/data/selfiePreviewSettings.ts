import { useSyncExternalStore } from "react";
import { File, Paths } from "expo-file-system";

// Where the recording preview sits and whether it's shrunk to a pill. Saved on the phone
// so it's the same next time, like the iOS app's "selfieCorner" and "selfieCollapsed".

export type SelfieCorner = "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

export type SelfieSettings = { corner: SelfieCorner; collapsed: boolean };

const DEFAULTS: SelfieSettings = { corner: "topRight", collapsed: false };
const CORNERS: readonly SelfieCorner[] = ["topLeft", "topRight", "bottomLeft", "bottomRight"];

const settingsFile = () => new File(Paths.document, "selfie-preview.json");

let current: SelfieSettings | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Read once, on first use. Missing or broken values mean the defaults.
function getSettings(): SelfieSettings {
  if (current) return current;
  current = DEFAULTS;
  try {
    const file = settingsFile();
    if (file.exists) {
      const data = JSON.parse(file.textSync()) as Partial<SelfieSettings> | null;
      current = {
        corner: CORNERS.includes(data?.corner as SelfieCorner)
          ? (data?.corner as SelfieCorner)
          : DEFAULTS.corner,
        collapsed: typeof data?.collapsed === "boolean" ? data.collapsed : DEFAULTS.collapsed,
      };
    }
  } catch {
    // Use the defaults.
  }
  return current;
}

function update(changes: Partial<SelfieSettings>) {
  current = { ...getSettings(), ...changes };
  listeners.forEach((listener) => listener());
  try {
    const file = settingsFile();
    if (!file.exists) file.create();
    file.write(JSON.stringify(current));
  } catch (err) {
    console.warn("Could not save the recording preview settings", err);
  }
}

export function useSelfieSettings(): SelfieSettings {
  return useSyncExternalStore(subscribe, getSettings);
}

export function setSelfieCorner(corner: SelfieCorner) {
  if (getSettings().corner !== corner) update({ corner });
}

export function setSelfieCollapsed(collapsed: boolean) {
  if (getSettings().collapsed !== collapsed) update({ collapsed });
}

// The corner nearest to a point, by which half of the area it's in.
export function nearestCorner(x: number, y: number, width: number, height: number): SelfieCorner {
  "worklet";
  const top = y < height / 2;
  const left = x < width / 2;
  if (top) return left ? "topLeft" : "topRight";
  return left ? "bottomLeft" : "bottomRight";
}
