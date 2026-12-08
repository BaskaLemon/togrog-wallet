import { Platform } from 'react-native';

/**
 * The API address. Set EXPO_PUBLIC_API_URL in .env (or in eas.json for store builds).
 * Locally, the Android emulator reaches your computer at 10.0.2.2, not localhost.
 */
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000')
).replace(/\/$/, '');
