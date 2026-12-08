# SpendAhead

SpendAhead is a group expense tracker being developed with Expo and React Native for Android. Planning and budget screens are implemented. The team is developing the remaining screens.

## Getting started

1. Install Node.js and npm and set up an Android emulator or a device with Expo Go. See [Expo's setup guide](https://docs.expo.dev/get-started/set-up-your-environment/).
2. Run `npm install`.
3. Run `npm run start`, then follow the terminal instructions to open the app on Android. Alternatively, use `npm run android` with an emulator configured.

## Structure

- `app/`: Expo Router routes and navigation layouts. The `(tabs)` group contains the initial placeholder screens.
- `components/`: shared UI components.
- `context/`, `schemas/`, `services/`, `utils/`: reserved for shared state, validation, database access and helpers as agreed by the team.
- `assets/`: app images and icons.

The planning screens use the same signed-in Supabase session as the dashboard.

## Financial planning (S04, S07, S08)

Open Settings to save opening cash, start date, future payday, safety buffer, and a default monthly budget. Home opens a read-only purchase preview and monthly budget details. A monthly override takes precedence over the default. Amounts are stored as integer CAD cents. Available funds deduct unpaid bills due before payday (including overdue bills) and the buffer from posted cash. The allowance rounds down over the calendar days from today up to, but excluding, payday.

### Shared Supabase integration

1. Configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` with the team project's URL and public client key before starting Expo.
2. Apply `supabase/planning.sql` once to create the per-user planning tables and policies. Then apply `supabase/planning-ledger.sql` to read transactions and bills together under the signed-in user's permissions.
3. The ledger treats each bill's `next_due_date` as its next unpaid occurrence. When recording a bill payment, the bill workflow must advance that date or remove a completed one-time bill to avoid reserving it again.

Run `node --test tests/planning.test.mjs` with Node 24+ for calculation tests. Run `npx tsc --noEmit` and `npx expo export --platform android` to check types and bundle the Android app.

## Scope changes and current limitations

Phase 2 described an offline, account-free application with device-only storage. The implementation instead uses Supabase and requires users to sign in.

The current Home screen provides financial summaries and links to planning features, but does not yet show the full allowance and budget summary from the Phase 2 mockup. The Bills screen does not yet show a reserve summary. Bill-linked expenses cannot be edited directly, and a bill's schedule cannot be changed after it has payment history.

Some planned interactions and visual details may differ from the Phase 2 mockups. These limitations describe the current implementation and are not necessarily final scope reductions.

## AI usage

The group used AI assistance for testing and for styling some of the repetitive UI elements across project screens. AI also assisted with related database scripts and tests.
