# Settings: Account

The **Account** section is the first thing on the Settings tab. It shows who's signed in, opens Clerk's profile screen, and signs out. It replaced the bare Clerk avatar button that used to sit unlabelled at the bottom.

## What it shows

| Row | Shows | Tap |
| --- | --- | --- |
| **Profile** | A 40 pt round avatar (`user.imageUrl`), the name (`user.fullName`), and the email under it. With no name, the email takes its place. A chevron on the right. | Opens **Account**, Clerk's profile screen |
| **Sign out** | Red "Sign out" | Asks first, then signs out |

While Clerk is still loading the user, the profile row shows a gray circle and "Loading…" and can't be tapped.

TalkBack reads the profile row as one button: "Account, {name}, {email}", hint "Opens your account settings".

## Account screen (`/account`)

- **What it is:** `src/app/account.tsx` renders Clerk's `UserProfileView` full screen, where the user can edit their name, email, password and devices. It's the same Clerk UI the avatar button opened.
- **How it opens:** it slides up as a modal, like the player.
- **Closing it:** Clerk's own dismiss button, or Android Back.
- **Signing out from inside Clerk's view:** the screen notices (`useAuth().isSignedIn` turns false) and goes back to the sign-in screen.

## Signing out

1. **The confirmation:** tapping **Sign out** shows "Sign out?", with "Downloaded lessons stay on this phone." and a red **Sign out** button.
2. **Then:** `useClerk().signOut()` runs, and the app returns to the sign-in screen (`router.replace("/")`). While it runs, the row shows a spinner.
3. **If it fails,** a toast reads "Couldn't sign out. Please try again."

**What stays and what goes:**
- **Stays:** downloads, text size and other settings saved on the phone are kept.
- **Goes:** event reminders are cancelled, and the phone is unregistered from new-event pushes. `NotificationsAuthWatcher` in `src/app/_layout.tsx` does this on any sign-out (see [event-reminders.md](event-reminders.md) and [push-notifications.md](push-notifications.md)).

## Files

| File | What it does |
| --- | --- |
| `src/app/(tabs)/settings.tsx` | `AccountSection`: the profile row and Sign out |
| `src/app/account.tsx` | Clerk's `UserProfileView`, and back to sign-in after a sign-out there |
| `src/app/_layout.tsx` | The `account` screen in the root stack, as a modal |
