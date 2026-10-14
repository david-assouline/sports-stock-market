// react-native-appsflyer ships TypeScript source that checks `typeof jest`
// at runtime; the app has no Jest globals, so declare the value it reads.
declare const jest: unknown
