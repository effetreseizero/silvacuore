// firebase.service.ts
import { Injectable } from '@angular/core';


//https://www.freakyjolly.com/ionic-firebase-crud-operations/#.X-mQOulKiEI
import { FirebaseApp } from '@angular/fire/compat';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import { AngularFireStorage } from '@angular/fire/compat/storage';

import { CoreFacade } from "../storage/core.facade";
import { User } from 'src/app/services/storage/user';

import * as firebase from 'firebase/app';
import 'firebase/firestore';
import { from, TimeoutError } from 'rxjs';

import { compress, compressAccurately } from 'image-conversion';
import { Firestore } from 'firebase/firestore';


@Injectable({
  providedIn: 'root'
})
export class SurveysService {

  user: User = null;

  collectionName = 'surveys';

  constructor(
    private firestore: AngularFirestore,
    private fireauth: AngularFireAuth,
    private firestorage: AngularFireStorage,
    private coreFacade: CoreFacade
  ) {

    this.user = null;
    this.coreFacade.getUser().subscribe((user) => {
      this.user = user;
    });
  }

  ngOnInit() {


  }

  //https://www.freakyjolly.com/ionic-firebase-crud-operations/#.X-mQOulKiEI
  read_user_surveys_collection() {

    return this.firestore.collection(
      this.collectionName,
      //https://stackoverflow.com/questions/49026589/angular-firestore-where-query-returning-error-property-does-not-exist-on
      //.where("userUID", "==", firebase.auth().currentUser.uid)
      ref => ref.where("user_uid", "==", this.user.uid)
    )
      .snapshotChanges();

  }

  read_sent_surveys_collection() {
    console.log("read_sent_surveys_collection");
    return this.firestore.collection(
      this.collectionName,
      //https://stackoverflow.com/questions/49026589/angular-firestore-where-query-returning-error-property-does-not-exist-on
      //.where("userUID", "==", firebase.auth().currentUser.uid)
      ref => ref.where("status", "==", "sent")
    )
      .snapshotChanges();

  }

  read_sent_nophoto_surveys_collection() {
    console.log("read_sent_surveys_collection");
    return this.firestore.collection(
      this.collectionName,
      //https://stackoverflow.com/questions/49026589/angular-firestore-where-query-returning-error-property-does-not-exist-on
      //.where("userUID", "==", firebase.auth().currentUser.uid)
      ref => ref.where("status", "==", "sent_nophoto")
    )
      .snapshotChanges();

  }

  read_review_surveys_collection() {
    console.log("read_review_surveys_collection");
    return this.firestore.collection(
      this.collectionName,
      //https://stackoverflow.com/questions/49026589/angular-firestore-where-query-returning-error-property-does-not-exist-on
      //.where("userUID", "==", firebase.auth().currentUser.uid)
      ref => ref.where("status", "==", "review")
    )
      .snapshotChanges();

  }

  read_archive_surveys_collection() {
    console.log("read_archive_surveys_collection");
    return this.firestore.collection(
      this.collectionName,
      //https://stackoverflow.com/questions/49026589/angular-firestore-where-query-returning-error-property-does-not-exist-on
      //.where("userUID", "==", firebase.auth().currentUser.uid)
      ref => ref.where("status", "==", "archive")
    )
      .snapshotChanges();

  }

  read_public_surveys_collection() {
    console.log("read_public_surveys_collection");
    return this.firestore.collection(
      this.collectionName,
      //https://stackoverflow.com/questions/49026589/angular-firestore-where-query-returning-error-property-does-not-exist-on
      //.where("userUID", "==", firebase.auth().currentUser.uid)
      ref => ref.where("status", "==", "public")
    )
      .snapshotChanges();

  }

  async create_surveys_document(data, photos) {

    data['user_uid'] = this.user.uid;
    data['user_email'] = this.user.email;
    data['deleted'] = false;
    if (navigator.onLine) {
      data['status'] = "sent";
    } else {
      data['status'] = "sent_nophoto";
    }
    //https://www.nuomiphp.com/eplan/en/2152.html
    let dt = new Date();

    //TO DO https://code.build/p/firestore-dates-and-timestamps-WjGiiQ
    data['created_time'] = dt.getTime();
    data['modified_time'] = dt.getTime();
    try {
      this.firestore.collection(this.collectionName).add(data).then(async (messageRef) => {

        // If Online Upload the image to Cloud Storage.
        if (navigator.onLine) {
          const promiseArray = [];
          for (let i = 0; i < photos.length; i++) {

            let blob = await fetch(photos[i].webviewPath).then(r => r.blob());
            //compress
            //https://github.com/WangYuLue/image-conversion
            //https://stackoverflow.com/questions/14672746/how-to-compress-an-image-via-javascript-in-the-browser

            promiseArray.push(compress(blob, {
              quality: 0.7,
              height: 1080,
            }))
          }
          await Promise.all(promiseArray).then((values) => {
            for (let i = 0; i < values.length; i++) {
              var filePath = 'users_photo/' + this.user.uid + '/' + messageRef.id + '/' + i + "." + photos[i].filetype;
              // Create file metadata including the content type
              var metadata = {
                contentType: 'image/' + photos[i].filetype,
              };
              this.firestorage.ref(filePath).put(values[i], metadata).then((fileSnapshot) => {
                fileSnapshot.ref.getDownloadURL().then((url) => {
                  let imagedata = {};
                  imagedata["photo_" + i + "_imageurl"] = url;
                  imagedata["photo_" + i + "_storageuri"] = fileSnapshot.metadata.fullPath;
                  messageRef.update(imagedata);
                });
              });
            }
          })
        };
      });
    } catch (error) {
      console.error('There was an error uploading to Cloud Storage:', error);
    }
  }


  read_surveys_document(surveyID) {
    console.log("read_surveys_document");
    return this.firestore.doc(this.collectionName + '/' + surveyID).get();
  }

  async update_surveys_document(surveyID, data, photos) {
    console.log("update_surveys_document");
    const docRef = this.firestore.doc(this.collectionName + '/' + surveyID);

    //TO DO https://code.build/p/firestore-dates-and-timestamps-WjGiiQ
    data['modified_time'] = Date.now();

    try {
      // Offline: aggiorno solo i dati (Firestore li accoda), le foto restano quelle attuali
      if (!navigator.onLine) {
        await docRef.update(data);
        return;
      }

      // Stato e proprietario si leggono dal documento: chi modifica puo' essere il manager, non l'autore
      const existing: any = (await docRef.get().toPromise()).data() || {};
      const ownerUid = existing.user_uid || this.user.uid;

      // Solo una segnalazione creata offline (senza foto) passa a "sent" quando le si aggiungono le foto.
      // Prima qualsiasi modifica online la rimetteva in "sent", anche se era in revisione.
      if (existing.status === "sent_nophoto" && photos.length > 0) {
        data['status'] = "sent";
      }
      await docRef.update(data);

      if (photos.length === 0) {
        return;
      }

      // Scarico e comprimo TUTTE le foto prima di caricarne qualcuna: le foto gia' presenti
      // arrivano dai download URL degli stessi path che verranno sovrascritti
      //https://github.com/WangYuLue/image-conversion
      const blobs = await Promise.all(photos.map(async (photo) => {
        const blob = await fetch(photo.webviewPath).then(r => r.blob());
        return compress(blob, { quality: 0.7, height: 1080 });
      }));

      const imagedata = {};
      const uploadedPaths = [];
      for (let i = 0; i < 3; i++) {
        if (i < blobs.length) {
          const filePath = 'users_photo/' + ownerUid + '/' + surveyID + '/' + i + "." + photos[i].filetype;
          const fileSnapshot = await this.firestorage.ref(filePath).put(blobs[i], { contentType: 'image/' + photos[i].filetype });
          imagedata["photo_" + i + "_imageurl"] = await fileSnapshot.ref.getDownloadURL();
          imagedata["photo_" + i + "_storageuri"] = fileSnapshot.metadata.fullPath;
          uploadedPaths.push(fileSnapshot.metadata.fullPath);
        } else {
          imagedata["photo_" + i + "_imageurl"] = "";
          imagedata["photo_" + i + "_storageuri"] = "";
        }
      }
      // Un solo update a upload completati: se un upload fallisce i campi foto del documento non vengono toccati
      await docRef.update(imagedata);

      // Rimuovo le foto precedenti non piu' referenziate (foto tolte o estensione cambiata)
      const stalePaths = this.photoStoragePaths(existing).filter(path => !uploadedPaths.includes(path));
      await this.deleteStorageFiles(stalePaths);
    } catch (error) {
      console.error('Errore durante l\'aggiornamento della segnalazione ' + surveyID + ':', error);
      throw error;
    }
  }

  async update_surveys_status(surveyID, data) {

    debugger;

    try {
      console.log("update_surveys_status");

      await this.firestore.doc(this.collectionName + '/' + surveyID).update(data);
      
    } catch (error) {
      console.error('There was an error uploading a file to Cloud Storage:', error);
    }
  }

  async delete_surveys_document(surveyID) {
    const docRef = this.firestore.doc(this.collectionName + '/' + surveyID);
    const survey: any = (await docRef.get().toPromise()).data() || {};

    // Prima marco la segnalazione come cancellata, poi rimuovo le foto: se la marcatura fallisce le foto restano.
    //https://www.nuomiphp.com/eplan/en/2152.html
    await docRef.update({
      deleted: true,
      deletedTime: Date.now()
    });

    // I path veri sono nel documento (photo_i_storageuri): includono l'uid dell'autore e l'estensione reale.
    // Prima si costruivano con l'uid di chi cancella e sempre ".jpeg", e Promise.all riceveva Observable:
    // le foto del manager, le png e gli errori andavano persi.
    await this.deleteStorageFiles(this.photoStoragePaths(survey));
  }

  private photoStoragePaths(survey: any): string[] {
    return [0, 1, 2]
      .map(i => survey["photo_" + i + "_storageuri"])
      .filter(path => !!path);
  }

  // Cancellazione best-effort: un file gia' assente non e' un errore, gli altri errori si loggano senza bloccare.
  private async deleteStorageFiles(paths: string[]): Promise<void> {
    await Promise.all(paths.map(path =>
      this.firestorage.ref(path).delete().toPromise().catch((error) => {
        if (error?.code !== 'storage/object-not-found') {
          console.warn('Impossibile cancellare ' + path + ':', error);
        }
      })
    ));
  }

}