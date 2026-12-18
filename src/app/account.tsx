import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { useAuth } from "@clerk/expo";
import { UserProfileView } from "@clerk/expo/native-components";
import { router } from "expo-router";

// Clerk's profile screen (name, email, password, devices), opened from Settings → Account.
// See docs/settings-account.md.
export default function AccountScreen() {
  const { isSignedIn, isLoaded } = useAuth({ treatPendingAsSignedOut: false });

  // Signing out inside Clerk's view: go back to the sign-in screen.
  useEffect(() => {
    if (isLoaded && !isSignedIn) router.replace("/");
  }, [isLoaded, isSignedIn]);

  return (
    <View style={styles.root}>
      <UserProfileView style={styles.root} isDismissible onDismiss={() => router.back()} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
