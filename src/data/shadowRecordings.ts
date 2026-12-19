import { useMemo, useSyncExternalStore } from "react";
import { Directory, File, Paths } from "expo-file-system";

// The shadowing recordings, kept on this phone only (never uploaded), one folder per
// lesson: <documents>/recordings/<mediaId>/<yyyyMMdd-HHmmss>.mp4. Same layout as the iOS
// app's ShadowRecordings (which saves .mov files).

export type ShadowRecording = {
  file: File;
  // When it was recorded, read from the file name (ms since epoch).
  date: number;
  size: number; // bytes
};

const NAME = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})\.mp4$/;

// Bumped on every change, so screens showing a list or a count read it again.
let version = 0;
const listeners = new Set<() => void>();

function changed() {
  version += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function root() {
  return new Directory(Paths.document, "recordings");
}

function folder(mediaId: number) {
  return new Directory(root(), String(mediaId));
}

const pad = (n: number) => String(n).padStart(2, "0");

// "20261219-153045", local time.
function fileStem(date: Date) {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

// Where a new recording for this lesson goes. Creates the folder; throws if it can't.
export function newRecordingFile(mediaId: number): File {
  const dir = folder(mediaId);
  dir.create({ intermediates: true, idempotent: true });
  return new File(dir, `${fileStem(new Date())}.mp4`);
}

// This lesson's recordings, newest first.
export function listRecordings(mediaId: number): ShadowRecording[] {
  const dir = folder(mediaId);
  try {
    if (!dir.exists) return [];
    const recordings: ShadowRecording[] = [];
    for (const entry of dir.list()) {
      if (!(entry instanceof File)) continue;
      const match = NAME.exec(entry.name);
      if (!match) continue;
      const [, y, mo, d, h, mi, s] = match.map(Number);
      recordings.push({
        file: entry,
        date: new Date(y, mo - 1, d, h, mi, s).getTime(),
        size: entry.size ?? 0,
      });
    }
    return recordings.sort((a, b) => b.date - a.date);
  } catch (err) {
    console.warn("Couldn't list recordings", err);
    return [];
  }
}

// How many recordings this lesson has; re-renders when one is added or deleted. The
// folder is read only when something changed, not on every player tick.
export function useRecordingCount(mediaId: number): number {
  const current = useSyncExternalStore(subscribe, () => version);
  return useMemo(() => {
    void current;
    return listRecordings(mediaId).length;
  }, [mediaId, current]);
}

// This lesson's recordings, newest first; re-renders when one is added or deleted.
export function useRecordings(mediaId: number): ShadowRecording[] {
  const current = useSyncExternalStore(subscribe, () => version);
  return useMemo(() => {
    void current;
    return listRecordings(mediaId);
  }, [mediaId, current]);
}

// A new recording finished saving.
export function recordingAdded() {
  changed();
}

export function deleteRecording(recording: ShadowRecording) {
  try {
    if (recording.file.exists) recording.file.delete();
  } catch (err) {
    console.warn("Couldn't delete recording", err);
  }
  changed();
}

// Every recording on the phone (for when the account is deleted).
export function deleteAllRecordings() {
  try {
    const dir = root();
    if (dir.exists) dir.delete();
  } catch (err) {
    console.warn("Couldn't delete recordings", err);
  }
  changed();
}
