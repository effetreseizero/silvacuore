export const environment = {
  production: true,
  // true solo in environment.emulator.ts (sviluppo locale con Firebase Emulator Suite)
  useEmulators: false,
  // null: si usa firebaseConfig di src/app/credentials.ts
  firebaseConfig: null as any,
};
