# Migration Summary: `_app/` Web Game → Expo (React Native) with Offline Support

This repo started with a legacy web game in `_app/` (React DOM + p5). We migrated it into an Expo app while keeping the game **offline from day 1** and runnable on **Android (Expo Go)** and **Web**.

---

## What we started with

- **Web entrypoint**: `_app/index.jsx` using `react-dom/client`
- **Game runtime**: p5 via `@p5-wrapper/react`
- **UI**: p5 “DOM” overlays (`p.createDiv`, `p.createButton`, etc.)
- **Web-only assumptions**: DOM APIs, browser behavior
- **Removed**: TogetherAI integration (now fully offline)

---

## Final architecture (what runs where)

### Native (Android/iOS via Expo Go)
- We render the game inside a **native WebView**.
- For reliability in Expo Go, we **inline the built JS/CSS into HTML** and load it via:
  - `source={{ html: ... }}`
- This avoids common WebView issues like:
  - `file://` + `<script type="module" src="...">` being blocked by origin/CORS rules (black screen).

### Web (browser)
- `react-native-webview` **does not support web**, so we use an:
  - `<iframe srcDoc="...">`
- We also **inline JS/CSS** into the `srcDoc` so there are no MIME/CORS issues serving `.bundle`.

---

## Key pieces we added

### 1) Offline web build pipeline (Vite)
We added a deterministic build that turns `_app/` into static assets shipped with the Expo app:

- **Config**: `vite.web-game.config.ts`
- **Output**: `assets/web-game/`
  - `assets/web-game/index.html`
  - `assets/web-game/assets/app.bundle`
  - `assets/web-game/assets/style.css`

Scripts:
- `npm run build:web-game`
- `npm run dev:web-game`

### 2) Metro/TypeScript support for bundling web artifacts
To bundle `index.html`, `style.css`, and `app.bundle` as Expo assets:

- **Metro**: `metro.config.js` adds `html`, `css`, `bundle` to asset extensions.
- **TS types**: `types/asset-modules.d.ts` declares modules for `*.html`, `*.css`, `*.bundle`.

### 3) Single-screen Expo Router app
We simplified the app to “just the game”:

- **Layout**: `app/_layout.tsx` (minimal `Stack`)
- **Game screen**: `app/index.tsx`
  - Loads offline bundle for both Web and Native
  - Uses WebView on native (dynamic require), iframe on web
  - Includes basic WebView error/console forwarding for debugging

We removed starter template routes/components (tabs/modal/themed UI).

---

## Important fixes we made along the way

### TogetherAI removed (fully offline)
- Removed TogetherAI/dotenv usage from `_app/MazeEscapeSketch.js`
- Replaced with a local commentary generator

### Tailwind removed (stable offline CSS)
- `_app/main.css` converted from Tailwind imports to plain CSS
- Added responsive, centered overlay primitives:
  - `.overlay-content`, `.overlay-title-row`, etc.

### p5 wrapper API update
- Updated `_app/App.tsx` to use `P5Canvas` (current `@p5-wrapper/react` export).

### Disable p5 Friendly Error System (web noise/errors)
Bundled/minified code can cause p5 FES to “parse” and error. We disabled it:
- `_app/index.jsx`: `p5.disableFriendlyErrors = true;`

---

## What you do day-to-day

### Edit game code
Most edits happen in:
- `_app/MazeEscapeSketch.js`
- `_app/main.css`
- `_app/App.tsx`
- `_app/index.jsx`

### Rebuild the shipped offline game bundle
Whenever `_app/` changes, rebuild:

```bash
npm run build:web-game
```

### Run Expo

```bash
npm run start
```

If Metro cache gets weird:

```bash
npx expo start -c
```

---

## Next steps (optional)

- **Audio**: currently a no-op in the sketch for offline WebView stability. Next step is moving audio to native via `expo-av` and triggering sounds via WebView ↔ RN messaging.
- **True native**: long-term we can replace p5 with `@shopify/react-native-skia` (or `expo-gl`) and migrate overlays into React Native UI.


