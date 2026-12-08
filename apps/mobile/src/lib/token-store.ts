import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { TokenStore } from './api';
import type { Tokens } from './types';

const KEY = 'togrog.tokens';

/** Keychain on iOS, Keystore-backed encrypted storage on Android. Tokens never touch AsyncStorage. */
const nativeStore: TokenStore = {
  async get() {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  },
  set: (tokens) => SecureStore.setItemAsync(KEY, JSON.stringify(tokens)),
  clear: () => SecureStore.deleteItemAsync(KEY),
};

/**
 * The browser build (used for previews) has no secure storage, so tokens stay in memory only:
 * never in localStorage, where any script on the page could read them. A reload signs you out.
 */
let memory: Tokens | null = null;
const memoryStore: TokenStore = {
  get: async () => memory,
  set: async (tokens) => {
    memory = tokens;
  },
  clear: async () => {
    memory = null;
  },
};

export const secureTokenStore: TokenStore = Platform.OS === 'web' ? memoryStore : nativeStore;
