// Metro config for apps/mobile.
// The app is its own npm project (not a workspace) so Expo's React never mixes
// with the website's. Shared code lives in ../../packages and has no
// dependencies, so we only watch it — modules always resolve from this app.
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const config = getDefaultConfig(__dirname)

config.watchFolders = [path.resolve(__dirname, '../../packages')]
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')]

module.exports = config
