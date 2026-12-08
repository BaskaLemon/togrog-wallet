import * as SecureStore from 'expo-secure-store';
import type { TokenStore } from './api';
import type { Tokens } from './types';

const KEY = 'togrog.tokens';

/** Keychain on iOS, Keystore-backed encrypted storage on Android. Tokens never touch AsyncStorage. */
export const secureTokenStore: TokenStore = {
  async get() {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  },
  set: (tokens) => SecureStore.setItemAsync(KEY, JSON.stringify(tokens)),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
