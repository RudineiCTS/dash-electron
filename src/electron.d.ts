export interface CompassAPI {
  getOsUsername: () => Promise<string>;
  getHasSeenWelcome: () => Promise<boolean>;
  setHasSeenWelcome: (value: boolean) => Promise<boolean>;
  setTheme?: (theme: 'dark' | 'light') => Promise<void>;
}

declare global {
  interface Window {
    compassAPI?: CompassAPI;
  }
}
