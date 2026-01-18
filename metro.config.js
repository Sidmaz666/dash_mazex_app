const { getDefaultConfig } = require('expo/metro-config');

// Allow bundling static WebView build artifacts (html/css/*.bundle) as Expo assets.
const config = getDefaultConfig(__dirname);

config.resolver.assetExts = Array.from(
  new Set([...config.resolver.assetExts, 'html', 'css', 'bundle'])
);

module.exports = config;


