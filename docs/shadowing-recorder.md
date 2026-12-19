# Shadowing recorder

While a lesson plays, the learner can film themselves with the front camera to practise shadowing. A port of the iOS app's `ShadowRecorder`, `ShadowRecordings` and the Record / Recordings buttons in `PlayerLayout.swift`. Recordings stay on the phone and are never uploaded.

## In the player

The grey menu row has **Favorites, Text size, Range, Record, Recordings**.

| Button | Behaviour |
| --- | --- |
| **Record** (gray ◉) | Starts recording. Greyed out while the lesson plays; tapping it then shows "Pause the lesson to start recording.". Record never starts the lesson: pause, tap Record, then tap Play. Disabled while the camera is starting or saving, before the lesson has loaded, and in fullscreen video. |
| **Stop** (red ■) | Shown while recording. Works at any time; the lesson keeps playing. |
| **Recordings** | Shows "Recordings (n)" when this lesson has some. The list itself comes in a later change, so the button is greyed out for now. |

While recording, a small mirrored selfie preview (112 × 150) with a red dot and the time floats over the player, like the iOS app's `FloatingSelfie`:
- **Drag it** (after moving 8 pt) and on release it springs to the nearest of the four corners.
- **Tap it** to shrink it to a pill (86 × 32) with only the red dot and the time; tap again to show the camera.
- **Insets:** 64 pt from the top and 244 pt from the bottom (above the seek bar, Play and the menu), measured from the safe area, and 12 pt from the sides.
- **Remembered:** the corner and the shrunk state are saved in `selfie-preview.json` (default: top right, not shrunk).
- **TalkBack:** double-tap shrinks or shows it; the actions "Move to top left", "Move to top right", "Move to bottom left" and "Move to bottom right" move it.
- **Never interrupts the recording:** the camera view keeps the same size and props the whole time. Shrinking moves the camera picture off the screen instead of hiding it, because Android's camera preview ignores transparency and rounded clipping.

**A recording stops and is saved when:** Stop is tapped, fullscreen video opens, the player closes, the app goes to the background (also when the screen locks), or it reaches **30 minutes**.

## Messages

| When | Toast |
| --- | --- |
| Camera refused | "Allow the camera in Settings to record yourself." |
| Microphone refused | "Allow the microphone in Settings to record yourself." |
| No headphones connected (recording still starts) | "Wear headphones so only your voice is recorded." |
| Saved | "Recording saved" |
| Saving failed | "Couldn't save the recording." |
| Couldn't start (no folder, camera error, camera not ready within 10 s) | "Couldn't start recording. Please try again." |
| Record tapped while playing | "Pause the lesson to start recording." |

## How it works

- **Camera:** `expo-camera`'s `CameraView` in `mode="video"`, `facing="front"`, `mirror` (the saved video is mirrored too), `videoQuality="720p"`. The app is portrait, so videos are portrait.
- **Starting:** permissions first (camera, then microphone), then the preview mounts, and `recordAsync({ maxDuration: 1800 })` is called from `onCameraReady`. A `CameraView` can only record once it's on screen in video mode.
- **The lesson keeps playing:** CameraX records audio without taking Android's audio focus, so expo-audio / expo-video playback continues.
- **Android's "background" during permission dialogs:** Android reports the app as in the background while a permission dialog is up, so the background stop is skipped while asking.
- **Don't change the camera's props while recording:** expo-camera restarts the camera on a prop change, which ends the recording. The timer lives in its own component for this reason.
- **Saving:** `recordAsync` writes to the cache folder; the file is then moved to `<documents>/recordings/<mediaId>/<yyyyMMdd-HHmmss>.mp4`. The move runs even if the player has closed in the meantime.
- **Headphones:** a small local Expo module, `modules/audio-route` (Android only), checks the phone's audio outputs for wired, Bluetooth, BLE or USB headphones, like iOS's `wearingHeadphones()`. In a build without it, the check is skipped (no toast).
- **Delete account:** `deleteAllRecordings()` removes every recording. The Android app doesn't have a Delete account button yet; it must call this when it gets one.

## Files

| File | What it does |
| --- | --- |
| `src/recording/useShadowRecorder.ts` | The recorder: phases (idle, starting, recording, stopping), permissions, start, stop, saving |
| `src/data/shadowRecordings.ts` | The recordings folder: new file names, list, count, delete, delete all |
| `src/components/player/SelfiePreview.tsx` | The floating camera preview with the red dot and timer: drag, snap, shrink |
| `src/data/selfiePreviewSettings.ts` | The saved corner and shrunk state |
| `src/components/player/PlayerLayout.tsx` | The Record / Stop and Recordings buttons, and when recording stops |
| `src/native/audioRoute.ts`, `modules/audio-route/` | The headphones check |
| `app.json` | The `expo-camera` plugin with the permission texts |
