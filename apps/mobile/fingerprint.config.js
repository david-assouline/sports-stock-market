// What counts toward the runtime version (app.json "runtimeVersion": fingerprint).
// Over-the-air updates only reach builds with the same fingerprint, so files
// that change on every release without touching native code must not count:
// build numbers (bumped per store build), .gitignore, package.json scripts
// and eas.json (build/submit settings). Without this, iOS build 4 and Android
// build 20 stopped matching master after routine release edits and could
// never receive an update.
/** @type {import('expo/fingerprint').Config} */
const { SourceSkips } = require('expo/fingerprint')

module.exports = {
  sourceSkips:
    SourceSkips.ExpoConfigVersions |
    SourceSkips.GitIgnore |
    SourceSkips.PackageJsonScriptsAll,
  ignorePaths: ['eas.json'],
}
