# Settings: Notifications

The **Notifications** section on the Settings tab, under Account, has the same rows and wording as the iOS app's `NotificationsSection.swift`.

```
NOTIFICATIONS
┌ Notifications are off for this app      [Turn on] ┐   only while the phone blocks them
│ Practice reminders can't reach you.                │
└────────────────────────────────────────────────────┘
┌ Practice reminder                        (switch)  ┐
│ Choose times                             (switch)  │   only while on
│ Reminder 1                     [8:00 AM]       ✕   │   one row per chosen time
│ + Add a time                                       │   until 5 times
└────────────────────────────────────────────────────┘
  footnote with the reminder time(s)
```

Details of the reminders: [practice-reminders.md](practice-reminders.md).

Event reminders and new-event pushes were removed together with the Pinned tab, like in the iOS app. On a phone updated from an older version, `src/notifications/removedFeatures.ts` cancels any event reminders still scheduled and deletes their channels and saved settings once at startup.

## A switch means "this will arrive"

- **What "on" means:** the switch shows **the saved setting AND the phone allowing notifications**.
- **While blocked:** it shows off, and the time rows are hidden.
- **Nothing is lost:** the saved setting stays. When notifications are allowed again, the switch shows the earlier choice, and the reminders are set up again.
- **Turning it on while notifications are blocked:**
  - It asks for permission (`askToTurnOn("get reminders")`).
  - If the user says no, a toast says "Allow notifications to get reminders.".
  - If Android won't ask again, a dialog "Notifications are off for this app" offers **Open Settings**.
- **Rows:** tapping the label flips the switch too, and TalkBack reads it as one switch.

## Times

- **Tap a time** to change it in Android's clock dialog. Picking a time that's already in the list shows "You already have a reminder at 9:00 AM.".
- **Add a time** adds the next free hour after the last time right away, like iOS; tap it to change it.
- **✕** removes a time. Removing the last one switches back to following the habit.

## The "Notifications are off" notice

- **When:** shown only while permission isn't granted.
- **The button:** **Turn on** while Android can still show its prompt. **Open Settings** once it can't (after two refusals), which calls `Linking.openSettings()`.
- **Coming back:** after the user allows notifications in Android settings and returns, the notice disappears.

## One shared permission state

`src/notifications/permission.ts` holds the permission (`{ granted, canAskAgain }`):
- `useNotificationPermission()` is used by the switch and the notice.
- `refreshPermission()` runs at startup, whenever the app comes back to the front, and after every request.
- **When permission goes from blocked to allowed,** `onPermissionGranted` re-runs `syncReminders()` (wired in `src/app/_layout.tsx`).

## Files

| File | What it does |
| --- | --- |
| `src/app/(tabs)/settings.tsx` | `NotificationsSection`: the notice and `PracticeGroup`, plus the full-row `SwitchRow` |
| `src/notifications/permission.ts` | The shared permission store, the watcher, and the request flow |
| `src/notifications/reminders.ts` | Schedules the daily reminders |
| `src/notifications/removedFeatures.ts` | One-time cleanup of the removed event notifications |
| `src/app/_layout.tsx` | `startPermissionWatch()`, `startReminders()`, the cleanup, and the resync when notifications are allowed again |
