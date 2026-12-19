import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

// The local native module in modules/video-info (Android only).
type VideoInfoModule = { durationAsync(uri: string): Promise<number> };

const VideoInfo =
  Platform.OS === "android" ? requireOptionalNativeModule<VideoInfoModule>("VideoInfo") : null;

// A local video's length in seconds; null if it can't be told (e.g. a build made before
// the module was added, or an unreadable file).
export async function videoDuration(uri: string): Promise<number | null> {
  if (!VideoInfo) return null;
  try {
    const seconds = await VideoInfo.durationAsync(uri);
    return seconds > 0 ? seconds : null;
  } catch {
    return null;
  }
}
