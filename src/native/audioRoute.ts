import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

// The local native module in modules/audio-route (Android only).
type AudioRouteModule = { isHeadphonesConnected(): boolean };

const AudioRoute =
  Platform.OS === "android" ? requireOptionalNativeModule<AudioRouteModule>("AudioRoute") : null;

// Whether the sound goes to headphones (wired, Bluetooth or USB). null when it can't be
// told, e.g. in a build made before the module was added.
export function isHeadphonesConnected(): boolean | null {
  if (!AudioRoute) return null;
  try {
    return AudioRoute.isHeadphonesConnected();
  } catch {
    return null;
  }
}
