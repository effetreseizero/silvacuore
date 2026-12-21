import { Injectable } from '@angular/core';

import { AngularFirestore } from '@angular/fire/compat/firestore';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import { ModalController, ToastController } from '@ionic/angular';

import { AuthenticationService } from '../auth/authentication.service';
import { PrivacyConsentComponent } from '../../components/privacy-consent/privacy-consent.component';
import { PRIVACY_POLICY_VERSION, UserConsent } from './privacy.config';

/**
 * Consensi dell'utente, salvati in Firestore users/{uid}:
 * - trattamento dei dati personali: OBBLIGATORIO, senza consenso l'utente viene disconnesso;
 * - comunicazioni via email (anche gli avvisi sullo stato delle segnalazioni): facoltativo, revocabile
 *   dalla pagina dell'account.
 * Il popup compare al primo accesso (anche agli utenti gia' registrati) e ogni volta che cambia
 * PRIVACY_POLICY_VERSION.
 */
@Injectable({
  providedIn: 'root'
})
export class ConsentService {

  private collectionName = 'users';

  // utente gia' controllato in questa sessione: authState puo' emettere piu' volte lo stesso utente
  private checkedUid: string = null;

  constructor(
    private firestore: AngularFirestore,
    private fireAuth: AngularFireAuth,
    private modalController: ModalController,
    private toastController: ToastController,
    private authService: AuthenticationService,
  ) { }

  /** Da chiamare una volta all'avvio dell'app. */
  public start(): void {
    this.fireAuth.authState.subscribe((user) => {
      if (!user) {
        this.checkedUid = null;
        return;
      }
      // chi non ha ancora verificato l'email non puo' usare l'app: il consenso si chiede dopo la verifica
      if (!user.emailVerified || user.uid === this.checkedUid) {
        return;
      }
      this.checkedUid = user.uid;
      this.ensureConsent(user.uid);
    });
  }

  public async getConsent(uid: string): Promise<UserConsent | null> {
    const snapshot = await this.firestore.doc<UserConsent>(this.collectionName + '/' + uid).get().toPromise();
    return snapshot.exists ? snapshot.data() : null;
  }

  public saveConsent(uid: string, emailConsent: boolean): Promise<void> {
    const now = Date.now();
    const consent: UserConsent = {
      privacy_accepted: true,
      privacy_version: PRIVACY_POLICY_VERSION,
      privacy_accepted_at: now,
      email_consent: emailConsent,
      email_consent_at: now,
    };
    return this.firestore.doc(this.collectionName + '/' + uid).set(consent, { merge: true });
  }

  public setEmailConsent(uid: string, emailConsent: boolean): Promise<void> {
    return this.firestore.doc(this.collectionName + '/' + uid).set({
      email_consent: emailConsent,
      email_consent_at: Date.now(),
    }, { merge: true });
  }

  private async ensureConsent(uid: string): Promise<void> {
    let consent: UserConsent | null;
    try {
      consent = await this.getConsent(uid);
    } catch (error) {
      // es. offline senza copia in cache: si riprova al prossimo accesso invece di chiedere di nuovo
      // il consenso a chi l'ha gia' dato
      console.warn('Impossibile leggere i consensi dell\'utente', error);
      this.checkedUid = null;
      return;
    }
    if (consent?.privacy_accepted && consent.privacy_version === PRIVACY_POLICY_VERSION) {
      return;
    }
    await this.askConsent(uid, consent?.email_consent ?? false);
  }

  private async askConsent(uid: string, emailConsent: boolean): Promise<void> {
    const modal = await this.modalController.create({
      component: PrivacyConsentComponent,
      componentProps: { emailConsent },
      backdropDismiss: false,
    });
    await modal.present();
    const { data, role } = await modal.onDidDismiss();

    // qualsiasi chiusura diversa da "Accetto" (anche tasto indietro) vale come rifiuto
    if (role !== 'accept') {
      this.checkedUid = null;
      await this.authService.SignOut();
      return;
    }

    try {
      await this.saveConsent(uid, !!data?.emailConsent);
    } catch (error) {
      console.error('Salvataggio del consenso non riuscito', error);
      // il popup ricomparira' al prossimo accesso
      this.checkedUid = null;
      const toast = await this.toastController.create({
        color: 'danger',
        position: 'top',
        duration: 5000,
        message: 'Non è stato possibile registrare il consenso. Ti verrà richiesto al prossimo accesso.',
      });
      await toast.present();
    }
  }
}
