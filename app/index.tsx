import { Asset } from 'expo-asset';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import appBundle from '../assets/web-game/assets/app.bundle';
import styleCss from '../assets/web-game/assets/style.css';
import indexHtml from '../assets/web-game/index.html';

// `react-native-webview` does not support the web platform. For web, we render the
// offline HTML via an <iframe>. For native, we load WebView via a dynamic require.
let NativeWebView: any = null;
if (Platform.OS !== 'web') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  NativeWebView = require('react-native-webview').WebView;
}

type WebBundle = {
  indexHtml: number;
  appBundle: number;
  css: number;
};

const WEB_BUNDLE: WebBundle = {
  indexHtml,
  appBundle,
  css: styleCss,
};

const SOUND_ASSETS = {
  bounce: require('../assets/audio/bounce.wav'),
  complete: require('../assets/audio/complete.wav'),
  crash: require('../assets/audio/crash.wav'),
  gameover: require('../assets/audio/gameover.wav'),
} as const;

type SoundId = keyof typeof SOUND_ASSETS;

type WebSource =
  | { kind: 'uri'; uri: string }
  | { kind: 'html'; html: string; baseUrl?: string };

async function ensureWebGameSource(): Promise<WebSource> {
  // Web: no FileSystem APIs. Use asset URIs and rewrite index.html to point to those URIs.
  if (Platform.OS === 'web') {
    const indexAsset = Asset.fromModule(WEB_BUNDLE.indexHtml);
    const bundleAsset = Asset.fromModule(WEB_BUNDLE.appBundle);
    const cssAsset = Asset.fromModule(WEB_BUNDLE.css);

    await Promise.all([indexAsset.downloadAsync(), bundleAsset.downloadAsync(), cssAsset.downloadAsync()]);

    const [, js, css] = await Promise.all([
      fetch(indexAsset.uri).then((r) => r.text()),
      fetch(bundleAsset.uri).then((r) => r.text()),
      fetch(cssAsset.uri).then((r) => r.text()),
    ]);

    // NOTE:
    // - On web, Metro serves unknown extensions (like `.bundle`) with a bad MIME type, so
    //   `<script type="module" src="...">` fails.
    // - Avoid patching the generated HTML (fragile). Instead, create a clean srcdoc that
    //   inlines the CSS + JS.
    // - Escape `</script>` so the browser doesn't terminate the script early.
    const safeJs = js.replaceAll('</script>', '<\\/script>');
    const safeCss = css.replaceAll('</style>', '<\\/style>');

    const rewritten = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Dash MazeX</title>
    <style>${safeCss}</style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module">
${safeJs}
    </script>
  </body>
</html>`;

    // If you ever need the original HTML for debugging, capture it from the first fetch above.
    return { kind: 'html', html: rewritten };
  }

  // Native (iOS/Android): IMPORTANT
  // Loading `<script type="module" src="file://...">` can be blocked due to CORS rules on "null" origins,
  // resulting in a black screen in Expo Go. To avoid that, inline the JS + CSS (no external fetch inside WebView).
  const indexAsset = Asset.fromModule(WEB_BUNDLE.indexHtml);
  const bundleAsset = Asset.fromModule(WEB_BUNDLE.appBundle);
  const cssAsset = Asset.fromModule(WEB_BUNDLE.css);

  await Promise.all([indexAsset.downloadAsync(), bundleAsset.downloadAsync(), cssAsset.downloadAsync()]);

  const bundleUri = bundleAsset.localUri ?? bundleAsset.uri;
  const cssUri = cssAsset.localUri ?? cssAsset.uri;

  const [js, css] = await Promise.all([
    FileSystem.readAsStringAsync(bundleUri),
    FileSystem.readAsStringAsync(cssUri),
  ]);

  const safeJs = js.replaceAll('</script>', '<\\/script>');
  const safeCss = css.replaceAll('</style>', '<\\/style>');

  const rewritten = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Dash MazeX</title>
    <style>${safeCss}</style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module">
${safeJs}
    </script>
  </body>
</html>`;

  return { kind: 'html', html: rewritten };
}

export default function GameScreen() {
  const [source, setSource] = useState<WebSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const soundEnabledRef = useRef(true);
  const soundsRef = useRef<Partial<Record<SoundId, Audio.Sound>>>({});

  useEffect(() => {
    let cancelled = false;
    ensureWebGameSource()
      .then((s) => {
        if (!cancelled) setSource(s);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    // Configure native audio mode (iOS silent switch etc.)
    if (Platform.OS === 'web') return;
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    }).catch(() => {});

    return () => {
      // Cleanup loaded sounds
      const sounds = soundsRef.current;
      soundsRef.current = {};
      void Promise.all(
        Object.values(sounds).map(async (s) => {
          try {
            if (s) await s.unloadAsync();
          } catch {}
        })
      );
    };
  }, []);

  async function playNativeSound(id: SoundId) {
    if (!soundEnabledRef.current) return;
    if (Platform.OS === 'web') return;

    const existing = soundsRef.current[id];
    if (existing) {
      await existing.replayAsync();
      return;
    }

    const { sound } = await Audio.Sound.createAsync(SOUND_ASSETS[id], {
      shouldPlay: false,
    });
    soundsRef.current[id] = sound;
    await sound.replayAsync();
  }

  const webViewSource = useMemo(() => {
    if (!source) return null;
    if (source.kind === 'html') return { html: source.html, baseUrl: source.baseUrl };
    const uri = source.uri;
    // WebView expects a URI. FileSystem paths are already `file://...` on iOS, but
    // on Android we ensure the prefix.
    const normalized =
      Platform.OS === 'android' && !uri.startsWith('file://') ? `file://${uri}` : uri;
    return { uri: normalized };
  }, [source]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Failed to load offline game</Text>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  if (!webViewSource) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.loadingText}>Loading game…</Text>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    // react-native-webview doesn't support web; use an iframe for web preview.
    if (!source || source.kind !== 'html') return null;
    return (
      <View style={styles.webView}>
        <iframe
          title="Dash MazeX"
          srcDoc={source.html}
          style={{ border: 0, width: '100%', height: '100%' }}
        />
      </View>
    );
  }

  return (
    <NativeWebView
      source={webViewSource}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowFileAccess
      allowFileAccessFromFileURLs
      allowUniversalAccessFromFileURLs
      scrollEnabled={false}
      nestedScrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      injectedJavaScriptBeforeContentLoaded={`
        (function () {
          function send(payload) {
            try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(payload)); } catch(e) {}
          }
          ['log','warn','error'].forEach(function(level){
            var orig = console[level];
            console[level] = function(){
              send({ type: 'console', level: level, args: Array.prototype.slice.call(arguments) });
              if (orig) return orig.apply(console, arguments);
            };
          });
          window.addEventListener('error', function (e) {
            send({ type: 'window-error', message: e && e.message, stack: e && e.error && e.error.stack });
          });
        })();
        true;
      `}
      onMessage={async (e: any) => {
        const raw = e.nativeEvent.data;
        try {
          const msg = JSON.parse(raw);
          if (msg?.type === 'sound' && typeof msg?.id === 'string') {
            const id = msg.id as SoundId;
            if (id in SOUND_ASSETS) await playNativeSound(id);
            return;
          }
          if (msg?.type === 'audioEnabled') {
            soundEnabledRef.current = !!msg.enabled;
            return;
          }
          console.log('WEBVIEW:', msg);
        } catch {
          console.log('WEBVIEW:', raw);
        }
      }}
      onError={(e: any) => setError(JSON.stringify(e.nativeEvent))}
      onHttpError={(e: any) => setError(JSON.stringify(e.nativeEvent))}
      style={styles.webView}
    />
  );
}

const styles = StyleSheet.create({
  webView: {
    flex: 1,
    backgroundColor: 'black',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'black',
  },
  loadingText: {
    marginTop: 10,
    color: 'white',
    opacity: 0.9,
  },
  errorTitle: {
    color: 'white',
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 8,
  },
  errorText: {
    color: 'white',
    opacity: 0.9,
    textAlign: 'center',
  },
});


