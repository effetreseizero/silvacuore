// Sviluppo locale con Firebase Emulator Suite: `npm run emulators` + `npm run serve:emulator`.
// Nessun dato reale: il progetto "demo-..." esiste solo negli emulatori locali.
export const environment = {
  production: false,
  useEmulators: true,
  firebaseConfig: {
    apiKey: 'demo-api-key',
    authDomain: 'demo-silvacuore.firebaseapp.com',
    projectId: 'demo-silvacuore',
    storageBucket: 'demo-silvacuore.appspot.com',
    appId: 'demo-app-id',
  } as any,
};
