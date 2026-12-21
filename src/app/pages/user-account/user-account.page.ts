import { Component, OnInit } from '@angular/core';

import { Router } from "@angular/router";

import { AuthenticationService } from "../../services/auth/authentication.service";

import { CoreFacade } from "../../services/storage/core.facade";
import { User } from 'src/app/services/storage/user';
import { ToastController } from '@ionic/angular';
import { ConsentService } from '../../services/consent/consent.service';
import { PRIVACY_POLICY_URL } from '../../services/consent/privacy.config';

@Component({
  selector: 'app-user-account',
  templateUrl: './user-account.page.html',
  styleUrls: ['./user-account.page.scss'],
})
export class UserAccountPage implements OnInit {

  user: User;

  // null finche' non e' stato letto da Firestore
  emailConsent: boolean = null;
  savingConsent = false;
  privacyPolicyUrl = PRIVACY_POLICY_URL;

  constructor(
    public authService: AuthenticationService,
    public router: Router,
    private coreFacade: CoreFacade, 
    private consentService: ConsentService,
    private toastController: ToastController,
  ) {

  }

  ngOnInit() {
    this.user=null;
    this.coreFacade.getUser().subscribe((user)=>{
      this.user=user;
      if (user?.uid) {
        this.consentService.getConsent(user.uid)
          .then((consent) => { this.emailConsent = !!consent?.email_consent; })
          .catch((error) => console.warn('Impossibile leggere i consensi', error));
      }
    });

  }

  async changeEmailConsent(event) {
    const value = !!event.detail.checked;
    if (!this.user?.uid || value === this.emailConsent) {
      return;
    }
    const previous = this.emailConsent;
    this.emailConsent = value;
    this.savingConsent = true;
    try {
      await this.consentService.setEmailConsent(this.user.uid, value);
    } catch (error) {
      console.error('Aggiornamento del consenso email non riuscito', error);
      this.emailConsent = previous;
      const toast = await this.toastController.create({
        color: 'danger', duration: 4000, position: 'top',
        message: 'Non è stato possibile salvare la preferenza. Riprova.',
      });
      await toast.present();
    } finally {
      this.savingConsent = false;
    }
  }

  public logout(){
    this.authService.SignOut();
  }

}
