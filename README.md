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

The planning service supports on-device and Supabase storage. Team database configuration is described below.

## Financial planning (S04, S07, S08)

Open Settings to save opening cash, start date, future payday, safety buffer, and a default monthly budget. Home opens a read-only purchase preview and monthly budget details. A monthly override takes precedence over the default. Amounts are stored as integer CAD cents. Available funds deduct unpaid bills due before payday (including overdue bills) and the buffer from posted cash. The allowance rounds down over the calendar days from today up to, but excluding, payday.

With neither public environment variable configured, the app persists planning inputs and monthly overrides on the device. The local preview uses an empty ledger until the team connects its transactions and bills. Cloud mode uses separate storage and does not import device-only plans.

### Shared Supabase integration

1. Review `supabase/planning.sql` against the existing team schema. Apply it to the team development database or adapt the service to equivalent existing planning tables.
2. Provide two user-scoped, security-invoker SQL views over the team's actual RLS-protected tables. Grant authenticated users read access consistent with source-table RLS. `spend_posted_entries(user_id, posted_on, amount_cents, kind)` supplies posted income and expenses with positive cents and kind income or expense. `spend_bill_reserves(user_id, due_on, amount_cents, paid)` supplies dated bills with nonnegative cents and a boolean payment status. Marking a bill paid and posting its expense should be one transaction.
3. Apply `supabase/planning-ledger.sql` after those views exist. The RPC reads both sources in one snapshot. A missing or inaccessible ledger shows an error and suppresses financial estimates.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` before starting Expo. Reuse the exported client in `services/planning.ts` for team screens so they share the same user session. With no existing session, cloud mode requires anonymous sign-ins enabled on the team project. Never supply a service-role key.

Run `node --test tests/planning.test.mjs` with Node 24+ for calculation tests. Run `npx tsc --noEmit` and `npx expo export --platform android` to check types and bundle the Android app. AI assistance was used to implement the planning screens, financial calculations, integration code and tests.
