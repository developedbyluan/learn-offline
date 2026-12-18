# Settings: Notifications

Every notification setting lives in one **Notifications** section on the Settings tab, under Account.

```
NOTIFICATIONS
┌ Notifications are off for this app      [Turn on] ┐   only while the phone blocks them
│ Practice reminders, event reminders and new events │
│ can't reach you.                                   │
└────────────────────────────────────────────────────┘
┌ Practice reminder                        (switch)  ┐
│ Choose times / time rows / Add a time              │   as before, only while on
└────────────────────────────────────────────────────┘
  footnote with the reminder time(s)
┌ Event reminders                          (switch)  ┐
│ 30 minutes before events you're going to           │
│ New pinned events                        (switch)  │
│ When a new event is pinned                         │
└────────────────────────────────────────────────────┘
```

| Switch | What it controls | Details |
| --- | --- | --- |
| Practice reminder | Daily local reminders | [practice-reminders.md](practice-reminders.md) |
| Event reminders | Local reminder 30 minutes before "I'll be there!" events | [event-reminders.md](event-reminders.md) |
| New pinned events | Server push when a message is pinned | [push-notifications.md](push-notifications.md) |

## A switch means "this will arrive"

- **What "on" means:** each switch shows **its saved setting AND the phone allowing notifications**.
- **While blocked:** all three show off, and the practice time rows are hidden.
- **Nothing is lost:** the saved settings stay as they were. When notifications are allowed again, the switches show the user's earlier choices, and everything is set up again.
- **Turning a switch on while notifications are blocked:**
  - It asks for permission (`askToTurnOn`).
  - If the user says no, a toast says so, for example "Allow notifications to get event reminders.".
  - If Android won't ask again, a dialog offers **Open settings**.
- **Rows:** each row is one control. Tapping the label flips the switch too, and TalkBack reads it as one switch with its description.

## The "Notifications are off" notice

- **When:** shown only while permission isn't granted.
- **The button:** **Turn on** while Android can still show its prompt. **Open settings** once it can't (after two refusals), which calls `Linking.openSettings()`.
- **Coming back:** after the user allows notifications in Android settings and returns, the notice disappears.

## One shared permission state

`src/notifications/permission.ts` holds the permission (`{ granted, canAskAgain }`) for every screen:
- `useNotificationPermission()` is used by the Settings switches, the notice, and the Pinned tab's "Get notified" card.
- `refreshPermission()` runs at startup, whenever the app comes back to the front, and after every request.
- **When permission goes from blocked to allowed,** `onPermissionGranted` re-runs `syncReminders()`, `resyncEventReminders()` and `syncPush()` (wired in `src/app/_layout.tsx`). Reminders and the push registration come back without restarting the app.
- **The permission flow:** `requestNotificationPermission()` and `askToTurnOn(purpose)` are the one prompt-and-fallback flow used everywhere.

## Files

| File | What it does |
| --- | --- |
| `src/app/(tabs)/settings.tsx` | `NotificationsSection`: the notice, `PracticeGroup` and `EventsGroup`, plus the full-row `SwitchRow` |
| `src/notifications/permission.ts` | The shared permission store, the watcher, and the request flow |
| `src/notifications/eventReminders.ts` | The Event reminders switch (`event-reminder-settings.json`) and `resyncEventReminders` |
| `src/notifications/push.ts` | Uses the shared permission state and flow |
| `src/app/_layout.tsx` | `startPermissionWatch()`, and the resync when notifications are allowed again |
