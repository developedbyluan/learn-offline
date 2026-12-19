import { useAuth } from "@clerk/expo";
import { AuthView } from "@clerk/expo/native-components";
import { Image } from "expo-image";
import { Redirect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import signInBackground from "../../assets/images/sign-in-background.jpg";

// Loading → spinner. Signed in → the tabs. Signed out → a full-screen picture with a
// "Sign In" button at the bottom that opens Clerk's sign-in, like the iOS app's MainScreen.
export default function MainScreen() {
  const { isSignedIn, isLoaded } = useAuth({ treatPendingAsSignedOut: false });

  if (!isLoaded) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (isSignedIn) {
    return <Redirect href="/(tabs)" />;
  }

  return <SignedOut />;
}

function SignedOut() {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      {/* Dark screen: light status bar text. */}
      <StatusBar style="light" />
      {/* Fills the whole screen, under the status bar and navigation bar too. */}
      <Image
        source={signInBackground}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
      />
      {/* Darker at the bottom so the button stands out. */}
      <View style={styles.gradient} pointerEvents="none" />
      <Pressable
        onPress={() => setIsAuthOpen(true)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { marginBottom: insets.bottom + 16 },
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.buttonText}>Sign In</Text>
      </Pressable>
      <Modal
        animationType="slide"
        visible={isAuthOpen}
        presentationStyle="pageSheet"
        onRequestClose={() => setIsAuthOpen(false)}
      >
        <AuthView onDismiss={() => setIsAuthOpen(false)} />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    flex: 1,
    justifyContent: "flex-end",
    // Shows while the picture loads.
    backgroundColor: "#000000",
  },
  // Same as iOS: clear at the top to black at 60% at the bottom, 260 pt tall.
  gradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 260,
    experimental_backgroundImage:
      "linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.6) 100%)",
  },
  // A large filled button, full width with 24 pt side margins.
  button: {
    marginHorizontal: 24,
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: "#0A84FF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  pressed: {
    opacity: 0.8,
  },
});
