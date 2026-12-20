This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Data

- This app does NOT use Expo Router. Navigation is a small state machine in `App.js` (tab + stack) with a custom floating tab bar (`src/components/TabBar.js`).
- Screens live in `src/screens/`, shared UI in `src/components/`, design tokens in `src/theme.js` (fixed design language — do not change colors/fonts).
- ALL data calls go through `src/api.js`. With no `EXPO_PUBLIC_API_URL`, requests go to the in-memory mock in `src/mock/server.js`. Screens must never import from `src/mock/` directly.
- AI calls (`aiChat`, `aiTestYorum`, `aiEtiket`, `aiAlternatif`) also live in `src/api.js` and go to the local AI server in `server/` (`EXPO_PUBLIC_AI_URL`). The Claude API key lives only in `server/.env`; never put it in the app or in any `EXPO_PUBLIC_*` variable. Registration, PHI and MRL facts come from the decision engine (`src/mock/katalog_kur.mjs`, `src/mock/motor/`); Claude only reads, explains and drafts.
- Cross-crop warnings are computed by the backend (`cross_warning`); the frontend only displays it.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
