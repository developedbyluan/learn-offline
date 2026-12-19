import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { Camera, type CameraView } from "expo-camera";
import { File } from "expo-file-system";
import { showToast } from "@/components/feedback/Toast";
import { newRecordingFile, recordingAdded } from "@/data/shadowRecordings";
import { isHeadphonesConnected } from "@/native/audioRoute";

// Records the learner's face and voice with the front camera while a lesson plays, for
// shadowing practice. Port of the iOS app's ShadowRecorder. Recordings stay on the phone
// (see shadowRecordings.ts).
//
// With expo-camera the camera lives in a CameraView, which has to be on screen in video
// mode before it can record. So starting goes: permissions → show the preview (phase
// "starting") → onCameraReady → recordAsync. The recorded file lands in the cache folder
// and is moved to recordings/<mediaId>/ when it's done.

export type RecorderPhase = "idle" | "starting" | "recording" | "stopping";

// Longest recording, so a forgotten one can't fill the phone.
const MAX_DURATION_SECONDS = 30 * 60;
// If the camera isn't ready by then (e.g. another app is using it), give up.
const CAMERA_READY_TIMEOUT_MS = 10_000;

// Moves the finished recording into place. Runs even after the player has closed.
function saveRecording(uri: string | undefined, target: File) {
  try {
    if (!uri) throw new Error("No file");
    new File(uri).move(target);
    recordingAdded();
    showToast("Recording saved");
  } catch (err) {
    console.warn("Recorder: couldn't save", err);
    try {
      if (uri) {
        const temp = new File(uri);
        if (temp.exists) temp.delete();
      }
    } catch {
      // Left in the cache folder, which the system clears.
    }
    showToast("Couldn't save the recording.");
  }
}

export function useShadowRecorder(mediaId: number) {
  const [phase, setPhaseState] = useState<RecorderPhase>("idle");
  const [since, setSince] = useState<number | null>(null);
  // The preview is on screen from when the permissions are granted until the file is closed.
  const [showsCamera, setShowsCamera] = useState(false);
  // Read in callbacks, which may run after the state has moved on.
  const phaseRef = useRef<RecorderPhase>("idle");
  const cameraRef = useRef<CameraView | null>(null);
  // Where the recording goes, picked when Record is tapped.
  const target = useRef<File | null>(null);
  // Waiting for the preview's onCameraReady to start writing.
  const armed = useRef(false);
  // While the permission dialogs are up: Android reports the app as "background" then,
  // which mustn't stop the recording that's being started.
  const asking = useRef(false);
  const readyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setPhase = useCallback((next: RecorderPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
    if (next === "idle") setShowsCamera(false);
  }, []);

  const clearReadyTimer = useCallback(() => {
    if (readyTimer.current) clearTimeout(readyTimer.current);
    readyTimer.current = null;
  }, []);

  const failToStart = useCallback(() => {
    armed.current = false;
    clearReadyTimer();
    target.current = null;
    showToast("Couldn't start recording. Please try again.");
    setPhase("idle");
  }, [clearReadyTimer, setPhase]);

  // Asks for camera and microphone access if needed, then shows the preview; recording
  // begins once the camera is ready. Shows a message and returns false if it can't.
  const start = useCallback(async () => {
    if (phaseRef.current !== "idle") return false;
    setPhase("starting");

    asking.current = true;
    try {
      const camera = await Camera.requestCameraPermissionsAsync();
      if (!camera.granted) {
        showToast("Allow the camera in Settings to record yourself.");
        setPhase("idle");
        return false;
      }
      const microphone = await Camera.requestMicrophonePermissionsAsync();
      if (!microphone.granted) {
        showToast("Allow the microphone in Settings to record yourself.");
        setPhase("idle");
        return false;
      }
    } catch (err) {
      console.warn("Recorder: couldn't ask for permission", err);
      failToStart();
      return false;
    } finally {
      asking.current = false;
    }
    // Stopped while asking. (The await means the phase may have changed.)
    if ((phaseRef.current as RecorderPhase) !== "starting") return false;

    if (isHeadphonesConnected() === false) {
      showToast("Wear headphones so only your voice is recorded.");
    }

    try {
      target.current = newRecordingFile(mediaId);
    } catch (err) {
      console.warn("Recorder: couldn't make the folder", err);
      failToStart();
      return false;
    }
    armed.current = true;
    setShowsCamera(true);
    clearReadyTimer();
    readyTimer.current = setTimeout(() => {
      if (armed.current) failToStart();
    }, CAMERA_READY_TIMEOUT_MS);
    return true;
  }, [mediaId, setPhase, failToStart, clearReadyTimer]);

  // The preview's onCameraReady. It can fire again later (e.g. after a camera restart),
  // so it only starts writing once.
  const onCameraReady = useCallback(() => {
    if (!armed.current) return;
    armed.current = false;
    clearReadyTimer();
    const camera = cameraRef.current;
    const file = target.current;
    if (!camera || !file || phaseRef.current !== "starting") {
      failToStart();
      return;
    }
    let promise: Promise<{ uri: string } | undefined>;
    try {
      promise = camera.recordAsync({ maxDuration: MAX_DURATION_SECONDS });
    } catch (err) {
      console.warn("Recorder: couldn't start", err);
      failToStart();
      return;
    }
    setSince(Date.now());
    setPhase("recording");
    // Settles when the recording ends: Stop, the 30-minute limit, or the camera going
    // away (player closed, app in the background).
    promise
      .then((result) => saveRecording(result?.uri, file))
      .catch((err: unknown) => {
        console.warn("Recorder: recording failed", err);
        showToast("Couldn't save the recording.");
      })
      .finally(() => {
        target.current = null;
        setSince(null);
        setPhase("idle");
      });
  }, [clearReadyTimer, failToStart, setPhase]);

  const onMountError = useCallback(() => {
    if (phaseRef.current === "starting") failToStart();
  }, [failToStart]);

  // Ends the recording; it's saved when the file closes.
  const stop = useCallback(() => {
    switch (phaseRef.current) {
      case "recording":
        setPhase("stopping");
        cameraRef.current?.stopRecording();
        break;
      case "starting":
        // Nothing is being written yet.
        armed.current = false;
        clearReadyTimer();
        target.current = null;
        setPhase("idle");
        break;
      default:
        break;
    }
  }, [setPhase, clearReadyTimer]);

  // The app going to the background stops and saves the recording.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background" && !asking.current) stop();
    });
    return () => subscription.remove();
  }, [stop]);

  // Closing the player stops it. The camera going away also ends the file, which is
  // still saved.
  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);
  useEffect(() => () => stopRef.current(), []);

  return {
    phase,
    since,
    isRecording: phase === "recording",
    isBusy: phase === "starting" || phase === "stopping",
    showsCamera,
    cameraRef,
    onCameraReady,
    onMountError,
    start,
    stop,
  };
}
