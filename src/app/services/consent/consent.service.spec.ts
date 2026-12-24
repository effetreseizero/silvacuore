import { Subject } from 'rxjs';
import { of, throwError } from 'rxjs';

import { ConsentService } from './consent.service';
import { PRIVACY_POLICY_VERSION } from './privacy.config';
import { PrivacyConsentComponent } from '../../components/privacy-consent/privacy-consent.component';

const flush = () => new Promise(resolve => setTimeout(resolve));

describe('ConsentService', () => {
  let authState: Subject<any>;
  let docs: { [path: string]: any };
  let writes: { path: string, data: any, options: any }[];
  let readError: any;
  let writeError: any;
  let modals: any[];
  let modalResult: { data?: any, role: string };
  let toasts: any[];
  let signOuts: number;
  let service: ConsentService;

  beforeEach(() => {
    authState = new Subject();
    docs = {};
    writes = [];
    readError = null;
    writeError = null;
    modals = [];
    modalResult = { role: 'refuse' };
    toasts = [];
    signOuts = 0;

    const firestore: any = {
      doc: (path: string) => ({
        get: () => readError ? throwError(readError) : of({ exists: !!docs[path], data: () => docs[path] }),
        set: (data: any, options: any) => {
          if (writeError) {
            return Promise.reject(writeError);
          }
          writes.push({ path, data, options });
          return Promise.resolve();
        },
      }),
    };
    const fireAuth: any = { authState };
    const modalController: any = {
      create: async (options: any) => {
        modals.push(options);
        return { present: async () => undefined, onDidDismiss: async () => modalResult };
      },
    };
    const toastController: any = {
      create: async (options: any) => { toasts.push(options); return { present: async () => undefined }; },
    };
    const authService: any = { SignOut: async () => { signOuts++; } };

    service = new ConsentService(firestore, fireAuth, modalController, toastController, authService);
    service.start();
  });

  it('primo accesso: chiede il consenso e salva privacy + scelta email con la versione corrente', async () => {
    modalResult = { role: 'accept', data: { emailConsent: true } };

    authState.next({ uid: 'u1', emailVerified: true });
    await flush();

    expect(modals.length).toBe(1);
    expect(modals[0].component).toBe(PrivacyConsentComponent);
    expect(modals[0].backdropDismiss).toBeFalse();
    expect(modals[0].componentProps).toEqual({ emailConsent: false });
    expect(writes.length).toBe(1);
    expect(writes[0].path).toBe('users/u1');
    expect(writes[0].options).toEqual({ merge: true });
    expect(writes[0].data).toEqual(jasmine.objectContaining({
      privacy_accepted: true,
      privacy_version: PRIVACY_POLICY_VERSION,
      email_consent: true,
    }));
  });

  it('consenso gia\' dato per la versione corrente: nessun popup', async () => {
    docs['users/u1'] = { privacy_accepted: true, privacy_version: PRIVACY_POLICY_VERSION, email_consent: false };

    authState.next({ uid: 'u1', emailVerified: true });
    await flush();

    expect(modals.length).toBe(0);
  });

  it('informativa cambiata: richiede il consenso proponendo la scelta email precedente', async () => {
    docs['users/u1'] = { privacy_accepted: true, privacy_version: 'vecchia', email_consent: true };

    authState.next({ uid: 'u1', emailVerified: true });
    await flush();

    expect(modals.length).toBe(1);
    expect(modals[0].componentProps).toEqual({ emailConsent: true });
  });

  it('rifiuto (o chiusura senza accettare): logout e nessun salvataggio', async () => {
    modalResult = { role: 'backdrop' };

    authState.next({ uid: 'u1', emailVerified: true });
    await flush();

    expect(signOuts).toBe(1);
    expect(writes.length).toBe(0);
  });

  it('email non verificata: nessun popup', async () => {
    authState.next({ uid: 'u1', emailVerified: false });
    await flush();

    expect(modals.length).toBe(0);
  });

  it('lo stesso utente emesso piu\' volte non apre due popup', async () => {
    modalResult = { role: 'accept', data: { emailConsent: false } };

    authState.next({ uid: 'u1', emailVerified: true });
    authState.next({ uid: 'u1', emailVerified: true });
    await flush();

    expect(modals.length).toBe(1);
  });

  it('consensi non leggibili (es. dispositivo nuovo offline): chiede comunque il consenso', async () => {
    readError = { code: 'unavailable' };
    modalResult = { role: 'accept', data: { emailConsent: false } };

    authState.next({ uid: 'u1', emailVerified: true });
    await flush();

    expect(modals.length).toBe(1);
    expect(writes.length).toBe(1);
  });

  it('whenSettled aspetta la chiusura del popup', async () => {
    let close: (r: any) => void;
    modalResult = null;
    (service as any).modalController.create = async (options: any) => {
      modals.push(options);
      return { present: async () => undefined, onDidDismiss: () => new Promise(r => { close = r; }) };
    };
    let settled = false;
    authState.next({ uid: 'u1', emailVerified: true });
    service.whenSettled().then(() => { settled = true; });
    await flush();
    expect(modals.length).toBe(1);
    expect(settled).toBeFalse();

    close({ role: 'accept', data: { emailConsent: false } });
    await flush();
    expect(settled).toBeTrue();
  });

  it('whenSettled si risolve subito senza utente', async () => {
    authState.next(null);
    await expectAsync(service.whenSettled()).toBeResolved();
  });

  it('salvataggio rifiutato (es. regole non aggiornate): avvisa l\'utente', async () => {
    modalResult = { role: 'accept', data: { emailConsent: false } };
    writeError = { code: 'permission-denied' };

    authState.next({ uid: 'u1', emailVerified: true });
    await flush();

    expect(toasts.length).toBe(1);
    expect(toasts[0].color).toBe('danger');
  });

  it('dopo il logout un altro utente viene controllato', async () => {
    modalResult = { role: 'accept', data: { emailConsent: false } };

    authState.next({ uid: 'u1', emailVerified: true });
    await flush();
    authState.next(null);
    authState.next({ uid: 'u2', emailVerified: true });
    await flush();

    expect(modals.length).toBe(2);
  });
});

describe('PrivacyConsentComponent', () => {
  it('"Accetto" non chiude il popup finche\' la privacy non e\' spuntata', () => {
    const dismissed: any[] = [];
    const component = new PrivacyConsentComponent({ dismiss: (data, role) => dismissed.push({ data, role }) } as any);

    component.accept();
    expect(dismissed.length).toBe(0);

    component.privacyAccepted = true;
    component.emailConsent = true;
    component.accept();
    expect(dismissed).toEqual([{ data: { emailConsent: true }, role: 'accept' }]);
  });
});
