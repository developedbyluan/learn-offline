# Shadowing recorder

While a lesson plays, the learner can film themselves with the front camera to practise shadowing. A port of the iOS app's `ShadowRecorder`, `ShadowRecordings` and the Record / Recordings buttons in `PlayerLayout.swift`. Recordings stay on the phone and are never uploaded.

## In the player

The grey menu row has **Favorites, Text size, Range, Record, Recordings**.

| Button | Behaviour |
| --- | --- |
| **Record** (gray ◉) | Starts recording. Greyed out while the lesson plays; tapping it then shows "Pause the lesson to start recording.". Record never starts the lesson: pause, tap Record, then tap Play. Disabled while the camera is starting or saving, before the lesson has loaded, and in fullscreen video. |
| **Stop** (red ■) | Shown while recording. Works at any time; the lesson keeps playing. |
| **Recordings** | Shows "Recordings (n)" when this lesson has some, and opens **My recordings**. Disabled while recording. Opening it pauses the lesson, so it doesn't play over a recording. |

While recording, a small mirrored selfie preview (112 × 150) with a red dot and the time floats over the player, like the iOS app's `FloatingSelfie`:
- **Drag it** (after moving 8 pt) and on release it springs to the nearest of the four corners.
- **Tap it** to shrink it to a pill (86 × 32) with only the red dot and the time; tap again to show the camera.
- **Insets:** 64 pt from the top and 244 pt from the bottom (above the seek bar, Play and the menu), measured from the safe area, and 12 pt from the sides.
- **Remembered:** the corner and the shrunk state are saved in `selfie-preview.json` (default: top right, not shrunk).
- **TalkBack:** double-tap shrinks or shows it; the actions "Move to top left", "Move to top right", "Move to bottom left" and "Move to bottom right" move it.
- **Never interrupts the recording:** the camera view keeps the same size and props the whole time. Shrinking moves the camera picture off the screen instead of hiding it, because Android's camera preview ignores transparency and rounded clipping.

**A recording stops and is saved when:** Stop is tapped, fullscreen video opens, the player closes, the app goes to the background (also when the screen locks), or it reaches **30 minutes**.

## My recordings

A port of the iOS app's `RecordingsSheet`: a sheet titled **My recordings** with a **Done** button.

- **Rows**, newest first: a blue ▶, the date and time ("Dec 19, 2026, 3:30 PM"), then the length and file size ("01:24 · 12.3 MB").
- **Tap a row** to watch it full screen (expo-video, with the phone's controls), titled with its date, with **Done**.
- **Save to Photos** (⬇): asks only for permission to add. On Android 10 and newer that needs no dialog; Android 9 and older asks for storage access. Toasts: "Saved to Photos", "Allow adding to Photos in Settings to save recordings.", "Couldn't save to Photos. Please try again.". The video shows up in Google Photos or the phone's Gallery app.
- **Share**: the system share sheet with the .mp4.
- **Swipe left** to delete, after "Delete this recording?" / "It will be removed from this phone. Copies saved to Photos stay there." / Delete / Cancel. TalkBack has a "Delete" action on each row.
- **Empty:** "No recordings yet" / "Tap Record in the player to film yourself shadowing this lesson.".
- **Footer:** "Recordings stay on this phone. Swipe left to delete one.".
- **The length** is read from the file by a small local module, `modules/video-info` (Android only). In a build without it, rows show only the size.
- **Permissions:** saving only adds to the library, so the app asks for no read access. In `app.json`, the `expo-media-library` plugin has `granularPermissions: []` (no `READ_MEDIA_IMAGES/VIDEO/AUDIO`, which Google Play reviews), and `READ_EXTERNAL_STORAGE` and `READ_MEDIA_VISUAL_USER_SELECTED` are in `android.blockedPermissions`. `WRITE_EXTERNAL_STORAGE` stays for Android 9 and older. The iOS text is "Saves a recording to your Photos when you ask.", as in the iOS app.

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
| `src/app/recordings/[mediaId].tsx` | My recordings |
| `src/app/recording-player.tsx` | Plays one recording |
| `src/native/videoInfo.ts`, `modules/video-info/` | A recording's length |
| `src/components/EmptyState.tsx` | The shared "nothing here" message (icon, title, help) |
| `app.json` | The `expo-camera` plugin with the permission texts |
