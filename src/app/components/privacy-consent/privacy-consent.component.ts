import { Component, Input } from '@angular/core';
import { ModalController } from '@ionic/angular';

import { PRIVACY_POLICY_URL } from '../../services/consent/privacy.config';

@Component({
  selector: 'app-privacy-consent',
  templateUrl: './privacy-consent.component.html',
  styleUrls: ['./privacy-consent.component.scss'],
})
export class PrivacyConsentComponent {

  /** Valore iniziale del consenso email (es. scelta precedente quando cambia la versione dell'informativa). */
  @Input() emailConsent = false;

  privacyAccepted = false;

  privacyPolicyUrl = PRIVACY_POLICY_URL;

  constructor(private modalController: ModalController) { }

  accept() {
    if (!this.privacyAccepted) {
      return;
    }
    this.modalController.dismiss({ emailConsent: this.emailConsent }, 'accept');
  }

  refuse() {
    this.modalController.dismiss(null, 'refuse');
  }
}
