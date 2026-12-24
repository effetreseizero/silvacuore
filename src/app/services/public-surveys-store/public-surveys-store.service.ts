import { CoreState } from './core.state';
import { Store } from './abstract.store';
import { Injectable } from '@angular/core';

import { Observable } from 'rxjs';


//https://www.freakyjolly.com/ionic-firebase-crud-operations/#.X-mQOulKiEI
import { AngularFireStorage } from '@angular/fire/compat/storage';

//https://www.techiediaries.com/angular-local-json-files/
import { HttpClient } from "@angular/common/http";


import { SurveysService} from '../../services/firestore/surveys.service';


const PUBLIC_GEOJSON_PATH = 'public_surveys/public_surveys.geojson';

function emptyGeoJson(): any {
  return {
    "type": "FeatureCollection",
    "name": "public_surveys",
    "crs": {
      "type": "name",
      "properties": {
        "name": "urn:ogc:def:crs:OGC:1.3:CRS84"
      }
    },
    "features": []
  };
}

/**
 * GeoJSON delle segnalazioni pubbliche su Firebase Storage: e' la sorgente della mappa in home.
 *
 * Il file viene riscritto per intero dal client a ogni pubblicazione/ritiro. Per non perdere dati:
 * - prima di ogni modifica si riscarica la versione attuale (mai lo stato letto all'avvio, che puo' essere vecchio);
 * - se il download fallisce per un motivo diverso da "file inesistente" l'operazione si interrompe
 *   invece di riscrivere il file partendo da una lista vuota;
 * - le operazioni dello stesso client sono serializzate.
 * Resta possibile una sovrascrittura tra due manager che pubblicano nello stesso istante
 * (Storage dal client non offre scritture condizionali): la finestra e' quella tra download e upload.
 */
@Injectable({
  providedIn: 'root'
})
export class PublicSurveysStore extends Store<CoreState> {

  public ready$: Promise<any>;

  private pendingWrite: Promise<any> = Promise.resolve();

  constructor(
    private firestorage: AngularFireStorage,
    private httpClient: HttpClient,
    private surveysService: SurveysService,
  ) {

    super(new CoreState());

    this.ready$ = this.fetchCurrentGeoJson()
      .catch((error) => {
        console.warn('GeoJSON pubblico non disponibile, uso una lista vuota solo in lettura', error);
        return emptyGeoJson();
      })
      .then((geojson) => {
        this.setStateValue(geojson);
        return geojson;
      });
  }

  public getPublicSurveys(): Promise<any> {
    return this.ready$.then(()=>{
      return this.state;
    });
  }

  public subscribePublicSurveys(): Observable<any> {
    return this.subscribe();
  }

  addPublicSurvey(surveyId): Promise<void> {
    return this.serialize(async () => {
      const snapshot = await this.surveysService.read_surveys_document(surveyId).toPromise();
      const survey: any = snapshot.data();
      if (!survey) {
        throw new Error('Segnalazione ' + surveyId + ' non trovata');
      }

      //https://stackoverflow.com/questions/2388115/get-locale-short-date-format-using-javascript/31663241
      const short_date = new Date(survey["data_ora_osservazione"]).toLocaleDateString("it");

      const publicSurveyRecord = {
        "type": "Feature",
        "properties": {
          "id": snapshot.id,
          "localita": survey["localita"],
          "short_date": short_date,
        },
        "geometry": {
          "type": "Point",
          "coordinates": [
            survey["longitudine"],
            survey["latitudine"]
          ]
        }
      };

      const geojson = await this.fetchCurrentGeoJson();
      //in testa all'array, senza duplicare un id gia' presente
      geojson.features = [publicSurveyRecord].concat(
        geojson.features.filter((x) => x?.properties?.id !== surveyId)
      );

      await this.uploadGeoJson(geojson);
      await this.surveysService.update_surveys_status(surveyId, { status: "public" });
    });
  }

  removePublicSurvey(surveyId, newStatus): Promise<void> {
    return this.serialize(async () => {
      const geojson = await this.fetchCurrentGeoJson();
      geojson.features = geojson.features.filter((x) => x?.properties?.id !== surveyId);

      await this.uploadGeoJson(geojson);
      await this.surveysService.update_surveys_status(surveyId, { status: newStatus });
    });
  }

  /**
   * Versione attuale del file su Storage. Lista vuota solo se il file non esiste;
   * qualsiasi altro errore (rete, permessi, file non valido) viene propagato.
   */
  private async fetchCurrentGeoJson(): Promise<any> {
    let url: string;
    try {
      url = await this.firestorage.ref(PUBLIC_GEOJSON_PATH).getDownloadURL().toPromise();
    } catch (error) {
      if (error?.code === 'storage/object-not-found') {
        return emptyGeoJson();
      }
      throw error;
    }
    const geojson: any = await this.httpClient.get(url).toPromise();
    if (!geojson || !Array.isArray(geojson.features)) {
      throw new Error('GeoJSON pubblico non valido');
    }
    return geojson;
  }

  //https://medium.com/@dorathedev/uploading-json-objects-as-json-files-to-firebase-storage-without-having-or-creating-a-json-file-38ad323af3c4
  private async uploadGeoJson(geojson: any): Promise<void> {
    const blob = new Blob([JSON.stringify(geojson)], { type: "application/json" });
    await this.firestorage.ref(PUBLIC_GEOJSON_PATH).put(blob, {
      contentType: "application/json",
      //la mappa e il prossimo read-modify-write devono sempre vedere la versione aggiornata
      cacheControl: "no-cache",
    });
    this.setStateValue(geojson);
  }

  private serialize(operation: () => Promise<void>): Promise<void> {
    const result = this.pendingWrite.then(operation);
    //la coda prosegue anche se un'operazione fallisce; l'errore arriva comunque al chiamante
    this.pendingWrite = result.catch(() => undefined);
    return result;
  }

  private setStateValue(value: any): void {
    this.state = value;
  }
}
