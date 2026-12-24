//https://ionicframework.com/docs/angular/your-first-app/2-taking-photos
import { Injectable } from '@angular/core';

import { ActionSheetController } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'


/** L'utente ha chiuso la scelta senza selezionare una foto: non e' un errore da mostrare. */
export class PhotoCancelledError extends Error {
  constructor() {
    super('Selezione della foto annullata');
    this.name = 'PhotoCancelledError';
  }
}

@Injectable({
  providedIn: 'root'
})
export class PhotoService {

  constructor(private actionSheetController: ActionSheetController) { }

  public async addNewToGallery(): Promise<Photo> {
    if (Capacitor.isNativePlatform()) {
      return this.nativePhoto();
    }
    return this.webPhoto();
  }

  private async nativePhoto(): Promise<Photo> {
    try {
      const capturedPhoto = await Camera.getPhoto({
        resultType: CameraResultType.Uri,
        source: CameraSource.Prompt,
        width: 800,
        quality: 70,
        correctOrientation: true,
        promptLabelHeader: 'Aggiungi foto',
        promptLabelPhoto: 'Dalla galleria',
        promptLabelPicture: 'Scatta una foto',
        promptLabelCancel: 'Annulla',
      });
      return {
        filetype: capturedPhoto.format,
        webviewPath: capturedPhoto.webPath
      };
    } catch (error) {
      if (/cancel/i.test(String(error?.message ?? error))) {
        throw new PhotoCancelledError();
      }
      throw error;
    }
  }

  /**
   * Web (Safari/PWA su iPhone compresi): niente fotocamera "custom" di pwa-elements (getUserMedia),
   * che su iOS falliva senza messaggi quando Safari negava il permesso. Si usa un <input type="file">,
   * cosi' fotocamera e galleria sono quelle del sistema operativo, con i suoi permessi.
   *
   * L'input va cliccato DENTRO il tocco dell'utente, altrimenti Safari lo blocca: per questo viene
   * creato e cliccato nell'handler del pulsante, che Ionic esegue in modo sincrono nel click.
   */
  private async webPhoto(): Promise<Photo> {
    let selection: Promise<Photo> = null;

    const actionSheet = await this.actionSheetController.create({
      header: 'Aggiungi foto',
      buttons: [
        {
          text: 'Scatta una foto',
          icon: 'camera-outline',
          handler: () => { selection = this.pickImageFile(true); }
        },
        {
          text: 'Dalla galleria',
          icon: 'images-outline',
          handler: () => { selection = this.pickImageFile(false); }
        },
        {
          text: 'Annulla',
          role: 'cancel'
        }
      ]
    });
    await actionSheet.present();
    await actionSheet.onDidDismiss();

    if (!selection) {
      throw new PhotoCancelledError();
    }
    return selection;
  }

  /**
   * @param useCamera true: apre direttamente la fotocamera (capture), false: scelta dalla libreria
   */
  public pickImageFile(useCamera: boolean): Promise<Photo> {
    return new Promise<Photo>((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (useCamera) {
        input.setAttribute('capture', 'environment');
      }
      input.style.display = 'none';

      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        input.remove();
        if (!file) {
          reject(new PhotoCancelledError());
          return;
        }
        // iOS converte le HEIC in JPEG quando accept e' "image/*"
        let filetype = 'jpeg';
        if (file.type === 'image/png') {
          filetype = 'png';
        } else if (file.type === 'image/gif') {
          filetype = 'gif';
        }
        resolve({
          filetype: filetype,
          webviewPath: URL.createObjectURL(file)
        });
      });
      // Evento "cancel" (Safari 16.4+, Chrome 113+). Sui browser che non lo hanno la promise resta
      // in sospeso, senza effetti: ogni richiesta crea un input nuovo.
      input.addEventListener('cancel', () => {
        input.remove();
        reject(new PhotoCancelledError());
      });

      document.body.appendChild(input);
      input.click();
    });
  }
}

export interface Photo {
  filetype: string;
  webviewPath: string;
}
