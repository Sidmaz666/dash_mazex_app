# Dash MazeX 🎮

A fast-paced maze escape game built with Expo and p5.js. Navigate through procedurally generated mazes, avoid obstacles, and reach the goal before time runs out!

## 🎯 Game Overview

Dash MazeX is a physics-based maze game where you control a ball through increasingly challenging levels. Each level features:
- **Procedurally generated mazes** with unique layouts
- **Time limits** that get tighter as you progress
- **Dynamic obstacles** (static and moving) that end your run on contact
- **Multiple environments** (water, grass, hay, stone, sand, ice, lava, void) with unique visual styles
- **Progressive difficulty** with more obstacles and tighter time limits per level

## 🎮 Controls

### Mobile (Touch)
- **Tap/hold left side** of screen → Move left
- **Tap/hold right side** of screen → Move right
- **Swipe up** → Jump
- **Swipe left/right** → Move in that direction
- **Swipe diagonally** → Move + Jump

### Desktop (Keyboard)
- **Left Arrow** → Move left
- **Right Arrow** → Move right
- **Spacebar** → Jump

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or later)
- npm or yarn
- Expo Go app (for mobile testing) or Android Studio/iOS Simulator

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd expo_game
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Build the web game bundle** (required before running)
   ```bash
   npm run build:web-game
   ```

4. **Start the Expo development server**
   ```bash
   npm start
   ```

   Or use platform-specific commands:
   ```bash
   npm run android    # Android emulator/device
   npm run ios        # iOS simulator
   npm run web        # Web browser
   ```

## 🛠️ Development

### Project Structure

```
expo_game/
├── _app/                    # Game source code (p5.js)
│   ├── MazeEscapeSketch.js  # Main game logic
│   ├── App.tsx              # React wrapper for p5
│   ├── main.css             # Game styles
│   └── index.jsx            # Web entry point
├── app/                     # Expo Router screens
│   ├── _layout.tsx          # Root layout
│   └── index.tsx            # Game screen (WebView wrapper)
├── assets/                  # Game assets
│   ├── audio/               # Sound effects
│   ├── images/              # Icons and branding
│   └── web-game/            # Built web game bundle
└── scripts/                 # Build utilities
```

### Development Workflow

1. **Edit game code** in `_app/MazeEscapeSketch.js` or `_app/main.css`
2. **Rebuild the web game bundle** after changes:
   ```bash
   npm run build:web-game
   ```
3. **Restart Expo** if needed:
   ```bash
   npm start -c  # -c clears cache
   ```

### Available Scripts

- `npm start` - Start Expo development server
- `npm run android` - Run on Android
- `npm run ios` - Run on iOS
- `npm run web` - Run in web browser
- `npm run build:web-game` - Build the web game bundle (required)
- `npm run dev:web-game` - Development server for web game (testing only)
- `npm run build:apk` - Build Android APK
- `npm run build:aab` - Build Android App Bundle
- `npm run build:ios` - Build iOS app
- `npm run lint` - Run ESLint

## 🏗️ Building for Production

### Android

```bash
# APK (for direct installation)
npm run build:apk

# App Bundle (for Play Store)
npm run build:aab
```

### iOS

```bash
npm run build:ios
```

### Web

The web build is automatically generated in `assets/web-game/` when you run `npm run build:web-game`.

## 🎨 Features

- **Procedural Maze Generation** - Each level is uniquely generated
- **Physics-Based Movement** - Realistic ball physics with gravity
- **Visual Effects** - Ball trails, 3D shading, environment-specific textures
- **Audio System** - Sound effects for actions (bounce, crash, complete, gameover)
- **Level Progression** - Increasing difficulty with more obstacles and tighter time limits
- **Offline-First** - Fully playable without internet connection
- **Cross-Platform** - Runs on Android, iOS, and Web

## 🐛 Troubleshooting

### Game controls stop working
If swipe/tap controls randomly stop working, the app should now auto-recover. If issues persist:
- Force close and restart the app
- Clear Expo cache: `npx expo start -c`

### Black screen on mobile
- Ensure you've run `npm run build:web-game` before starting Expo
- Clear Metro cache: `npx expo start -c`

### Build errors
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`
- Clear Expo cache: `npx expo start -c`

## 📝 License

[Add your license here]

## 👤 Author

**sidmaz666**

---

Built with ❤️ using [Expo](https://expo.dev) and [p5.js](https://p5js.org)
