# SpendAhead

SpendAhead is a group expense tracker being developed with Expo and React Native for Android. The current screens are placeholders for the team's agreed designs and features.

## Getting started

1. Install Node.js and npm and set up an Android emulator or a device with Expo Go. See [Expo's setup guide](https://docs.expo.dev/get-started/set-up-your-environment/).
2. Run `npm install`.
3. Run `npm run start`, then follow the terminal instructions to open the app on Android. Alternatively, use `npm run android` with an emulator configured.

## Structure

- `app/`: Expo Router routes and navigation layouts. The `(tabs)` group contains the initial placeholder screens.
- `components/`: shared UI components.
- `context/`, `schemas/`, `services/`, `utils/`: reserved for shared state, validation, database access and helpers as agreed by the team.
- `assets/`: app images and icons.

Navigation, feature ownership, database schema and shared interfaces should be confirmed with the team. Supabase is not configured yet; never commit secrets or put a privileged Supabase key in the mobile client. Add team members, attributions, environment requirements, and AI usage documentation before submission.

## AI assistance

AI usage will be documented here.
