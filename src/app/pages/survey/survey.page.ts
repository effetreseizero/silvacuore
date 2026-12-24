//https://www.freakyjolly.com/ionic-firebase-crud-operations/#.X-2m2On0mEJ

//https://www.joshmorony.com/advanced-forms-validation-in-ionic-2/



import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';

import { Router, ActivatedRoute, RouteReuseStrategy } from '@angular/router';
import { IonContent,IonSlides, NavController,Platform, ToastController  } from '@ionic/angular';


import { FormGroup, Validators, FormBuilder } from '@angular/forms';

import { SurveysService} from '../../services/firestore/surveys.service';
import { Survey} from '../../services/firestore/survey';

import { AlertController } from '@ionic/angular';

import { ModalController } from '@ionic/angular';
import { InfoListPage } from '../../modal/info-list/info-list.page';
import { NewSurveyHelperPage } from '../../modal/new-survey-helper/new-survey-helper.page';
import { CoordsEditPage } from '../../modal/coords-edit/coords-edit.page'

import { PopoverController } from '@ionic/angular'; 
import { ActionSheetController } from '@ionic/angular';

import { SurveyHelperPopoverComponent } from '../../components/survey-helper-popover/survey-helper-popover.component';

import {CameraSource} from '@capacitor/camera'


//https://ionicframework.com/docs/angular/your-first-app/2-taking-photos
import { PhotoService, Photo, PhotoCancelledError } from '../../services/photo/photo.service';


//https://medium.com/runic-software/a-simple-guide-to-openlayers-in-angular-b10f6feb3df1
import {OlMapComponent} from '../../components/ol-map/ol-map.component';

//https://forum.ionicframework.com/t/generating-a-openlayers-map-as-a-component/161373/4

import {Map,View, Feature} from "ol";
import {Vector as VectorSource ,OSM,Cluster} from "ol/source";
import {Style,Icon,Fill,Circle,Stroke, Text as TextStyle, RegularShape} from 'ol/style';
import {Tile,WebGLPoints,Layer, Vector as VectorLayer} from "ol/layer";
import {Point} from "ol/geom";
import { fromLonLat , transform} from "ol/proj";


//import IconAnchorUnits from 'ol/style/IconAnchorUnits';
//import IconOrigin from 'ol/style/IconOrigin';


//https://dev.to/saviosantos0808/real-time-localization-using-ionic-framework-and-google-spreadsheets-35pe
import { Geolocation } from '@capacitor/geolocation';

//https://firebase.google.com/docs/firestore/solutions/geoqueries
import{ geohashForLocation } from 'geofire-common';
import{ coordinateRelationship } from 'ol/extent';


//https://stackoverflow.com/questions/58651389/router-guards-in-angular-8
import { CanComponentDeactivate} from '../../services/deactivate/deactivate.guard';

import { LoadingController } from '@ionic/angular';
import { OlMapComponentSurvey } from 'src/app/components/ol-map-survey/ol-map-survey.component';

import { UserOptionsService } from '../../services/options/user-options.service';
import { LocationService } from '../../services/location/location.service';



@Component({
  selector: 'app-survey',
  templateUrl: './survey.page.html',
  styleUrls: ['./survey.page.scss'],
})
export class SurveyPage implements OnInit, OnDestroy {

  @ViewChild(IonContent) content: IonContent;

  surveyId = "0";
  private survey=null;

  private editable = true;
  private newsurvey = false;

  public avanzateActivated = false;

  public surveyForm: FormGroup;
  public submitAttempt: boolean = false;

  //https://gist.github.com/mdorchain/90ee6a0b391b6c51b2e27c2b000f9bdd
  @ViewChild('surveySlider', { static: true }) surveySlider: IonSlides;
  slideOptsSurveySlider = {
    initialSlide: 0,  
    //with autoHeigth Openlayers Map is not correctly resized, even if map.autoSize() is called onSlideChanged
    //autoHeight: true
  };

  slideDisablePrevBtn = true;
  slideDisableNextBtn = false;
  slideSelected = 0;
  slideNameArray = ["Passo 1: Dati","Passo 1: Avanzate","Passo 2: Foto","Passo 3: Mappa"];
  

  //https://www.pluralsight.com/guides/using-template-reference-variables-to-interact-with-nested-components
  @ViewChild('app_ol_map_survey') olMapComponentSurvey:OlMapComponentSurvey;
  map: Map;
  baseMap: String;

  preventBack = true;

  //https://stackoverflow.com/questions/58651389/router-guards-in-angular-8
  canDeactivate =  () => {
    console.log('back button');
    if(this.preventBack){
      this.cancelEdit();
      

      //https://stackoverflow.com/questions/12381563/how-can-i-stop-the-browser-back-button-using-javascript
      history.pushState(null, document.title, location.href);
      return false;
    } else {
      return true;
    }
  };

  surveyPositionVectorSource= new VectorSource({
    features: []
  });

  gpsPositionVectorSource= new VectorSource({
    features: []
  });

  photos: Photo[] = [];

  geoLocationWatch:any;
  geoLocationWatchStarted = false;
  coords: any = [];
  lastcoords:any = {latitude:0,longitude:0,accuracy:0};
  gpsPositionSetted = false;
  user_email: any;
  created_time: any;
  modified_time: any;
  constructor(
    private activatedRoute:ActivatedRoute,
    private navController: NavController,
    private router:Router,
    public formBuilder: FormBuilder,
    private surveysService:SurveysService,
    private alertController:AlertController,
    private toastController:ToastController,
    public photoService: PhotoService,
    public modalController: ModalController,
    public loadingController: LoadingController,
    private popoverController: PopoverController,
    public actionSheetController: ActionSheetController,
    private userOptionsService: UserOptionsService,
    private locationService: LocationService,
    public platform: Platform
  ) {
    debugger;

    this.surveyForm = this.formBuilder.group({
      data_ora_osservazione: ['', [Validators.required]],
      localita: ['', [Validators.required]],
      tipologia: ['', [Validators.required]],
      identificazione: ['', [Validators.required]],      
      nome_comune: ['',[]],
      loc_problema: ['', [Validators.required]],
      commenti: ['', []],
      avanzate: ['', []],
      specie: ['', []],
      nome_scientifico: ['',[]],
      sintomo_0: ['', []],
      sintomo_1: ['', []],
      sintomo_2: ['', []],
      diffusione_perc: ['', []],
      alberi_morti: ['', []],
      latitudine: ['', []],
      longitudine: ['', []],
      quota: ['', []],
      accuratezza: ['', []],
    });
   }

  ngOnInit() {

    //https://ionicacademy.com/pass-data-angular-router-ionic-4/
    this.activatedRoute.queryParams.subscribe(params => {

      //
      // EDIT existing survey
      //

      if (this.router.getCurrentNavigation().extras.state) {

        this.surveyId = this.router.getCurrentNavigation().extras.state.id;

        //read survey data

        this.surveysService.read_surveys_document(this.surveyId).subscribe((data)=>{

          this.newsurvey = false;

          this.survey=data.data();

          this.user_email = this.survey.user_email;
          this.created_time = (new Date(this.survey.created_time)).toString();
          this.modified_time = (new Date(this.survey.modified_time)).toString();

          //https://angular.io/guide/deprecations#ngmodel-with-reactive-forms
          //https://ultimatecourses.com/blog/angular-2-form-controls-patch-value-set-value
          this.surveyForm.patchValue(this.survey);

          if(this.survey["status"]==="public"||this.survey["status"]==="archive"){
            this.editable = false;
            this.surveyForm.disable();
          }

          this.avanzateActivated = this.surveyForm.get("avanzate").value;

          this.photos = [];
          for (let i=0;i<3;i++){
            if(this.survey["photo_"+i+"_imageurl"]){
              this.photos.push({
                filetype: "jpeg",
                webviewPath: this.survey["photo_"+i+"_imageurl"]
              })
            }
          }


          this.surveyPositionVectorSource.clear();
          let surveyPositionFeature = new Feature();
          
          surveyPositionFeature.setGeometry(this.survey.longitudine&&this.survey.latitudine ? new Point(fromLonLat([this.survey.longitudine, this.survey.latitudine])) : null);
          this.surveyPositionVectorSource.addFeature(surveyPositionFeature)

          this.olMapComponentSurvey.centerOn(this.survey.longitudine,this.survey.latitudine);
          this.gpsPositionSetted=true;
        });

      //
      // NEW survey
      //

      }else{
        this.surveyId = "0";

        this.newsurvey = true;
        this.editable = true;

        this.surveyForm.get('data_ora_osservazione').patchValue(new Date().toJSON());
        
        this.avanzateActivated = false;

        this.surveyForm.get("avanzate").setValue(false);
        
        this.surveyForm.get("avanzate").valueChanges.subscribe(async (checked)=>{
          if(!checked){
            const alert = await this.alertController.create({
              header: 'Le informazioni avanzate saranno cancellate. Confermi?',
              buttons: [
                {
                  text: 'Cancel',
                  role: 'cancel',
                  cssClass: 'secondary',
                  handler: () => {
                    this.surveyForm.patchValue({
                      avanzate: true
                    });
                    this.avanzateActivated = true;
                  }
                },
                {
                  text: 'Ok',
                  handler: () => {
                    this.surveyForm.patchValue({
                      specie: "",
                      nome_scientifico: "",
                      sintomo_0: "",
                      sintomo_1: "",
                      sintomo_2: "",
                      diffusione_perc: "",
                      alberi_morti: "", 
                    });
                    this.avanzateActivated = false;
                  }
                }
              ]
            });
        
            await alert.present();
          } else {
            this.avanzateActivated = true;
          } 
        });
        
      }
    });

    //https://www.tektutorialshub.com/angular/valuechanges-in-angular-forms/#:~:text=The%20ValueChanges%20is%20an%20event,time%20and%20respond%20to%20it.
        
  }

  ionViewDidEnter(){
    this.userOptionsService.readSurveyHelper().then((toshow)=>{
      if(!toshow.value){
        setTimeout(async ()=>{
          let popover = await this.popoverController.create({
              component: SurveyHelperPopoverComponent,
              cssClass: 'popover_setting',
              translucent: true
            });
          
          await popover.present();          
      
        },500);
      }
    });
  }

  async showNewSurveyHelper(){
  
    const modal = await this.modalController.create({
      component: NewSurveyHelperPage,
    });
    return await modal.present();
  
  }
  

  formatDate(date) {
    debugger;
    const d = new Date(date);
    let month = '' + (d.getMonth() + 1);
    let day = '' + d.getDate();
    const year = d.getFullYear();
    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;
    let hours = ''+d.getHours();
    let minutes = ''+d.getMinutes();
    return [year, month, day].join('-')+' '+hours+":"+minutes;
  }

  

  /**
   * Cancel survey button
   */
  async cancelEdit() {
    if(this.editable){
      this.submitAttempt = true;

      const alert = await this.alertController.create({
        header: 'Sei sicuro di voler annullare le modifiche?',
        buttons: [
          {
            text: 'Cancel',
            role: 'cancel',
            cssClass: 'secondary',
            handler: () => {}
          },
          {
            text: 'Ok',
            handler: () => {
              this.preventBack = false;
              this.navController.back();
            }
          }
        ]
      });

      await alert.present();
    }else{
      this.navController.back();
    }
    
  }

  /**
   * Save survey button
   */
  async saveSurvey() {

    let online = navigator.onLine;

    this.submitAttempt = true;


    if(!this.surveyForm.valid){
      this.surveySlider.slideTo(0);
    } else if(!this.gpsPositionSetted){
      this.surveySlider.slideTo(3);
    } else if(this.photos.length==0 && online){
        this.surveySlider.slideTo(2);
    } else{
      if(!online){
        const alert = await this.alertController.create({
          header: 'Assenza connessione Internet!',
          subHeader: 'La segnalazione verrà salvata sul dispositivo, ad eccezione delle foto',
          message: 'Si consiglia di scattare le foto con la App del dispositivo e salvarle in memoria. La segnalazione sarà salavata in bozza e le foto potranno essere inserite successivamente quando si avrà una connessione ad Internet',
          buttons: [
                       {
              text: 'Ok',
              handler: () => {
              }
            }
          ]
        });
        await alert.present();
        await alert.onDidDismiss();
      }
      const alert = await this.alertController.create({
        header: 'Confermi salvataggio segnalazione?',
        buttons: [
          {
            text: 'Cancel',
            role: 'cancel',
            cssClass: 'secondary',
            handler: () => {}
          },
          {
            text: 'Ok',
            handler: async () => {
              
              // TO DO FOR ALL Controller pop up !
              // https://github.com/ionic-team/ionic-framework/issues/17450
              //

              const loading = await this.loadingController.create({
                cssClass: 'my-custom-class',
                message: 'Invio dati ...',
              });
              await loading.present();
              //new survey
              if(this.surveyId=="0"){
                this.surveysService.create_surveys_document(this.surveyForm.value,this.photos).then(async()=>{
                  loading.dismiss();
                  const toast = await this.toastController.create({
                    color: 'secondary',
                    position: 'middle',
                    duration: 4000,
                    message: 'Grazie per la segnalazione!<br>Sarà presa in carico dal nostro team al più presto.',
                  });
                  await toast.present().then(()=>{
                    this.preventBack = false;
                    this.router.navigate(['/surveys']);
                  }); 
                });
              //edit survey
              }else{
                this.surveysService.update_surveys_document(this.surveyId, this.surveyForm.value,this.photos).then(async()=>{
                  loading.dismiss();
                  const toast = await this.toastController.create({
                    color: 'secondary',
                    position: 'middle',
                    duration: 4000,
                    message: 'Modifiche registrate.',
                  });
                  await toast.present().then(()=>{
                    this.preventBack = false;
                    this.navController.back();
                  });
                }).catch(async(error)=>{
                  loading.dismiss();
                  const errorAlert = await this.alertController.create({
                    header: 'Salvataggio non riuscito',
                    message: 'Le modifiche non sono state registrate. Controlla la connessione e riprova.',
                    buttons: ['Ok']
                  });
                  await errorAlert.present();
                });
              }
            }
          }
        ]
      });
  
      await alert.present();
    }
  }

  /**
   * Form error toast
   * @param data error message
   */

  async showErrorToast(data: any) {
    let toast = await this.toastController.create({
      message: data,
      duration: 3000,
      position: 'top'
    });

    toast.present();
  }

  async sintomiInfo(){
    const modal = await this.modalController.create({
      component: InfoListPage,
    });
    return await modal.present();
    
  }

  /**
   * Slider managment
   * @param $event 
   */
  //https://gist.github.com/mdorchain/90ee6a0b391b6c51b2e27c2b000f9bdd
 

  async slideChange($event) {
    let prom1 = this.surveySlider.isBeginning();
    let prom2 = this.surveySlider.isEnd();

    Promise.all([prom1, prom2]).then((data) => {
      data[0] ? this.slideDisablePrevBtn = true : this.slideDisablePrevBtn = false;
      data[1] ? this.slideDisableNextBtn = true : this.slideDisableNextBtn = false;
    });

    this.slideSelected = await this.surveySlider.getActiveIndex();
    //posizione live solo sulla mappa: il permesso viene chiesto quando serve, non all'apertura del modulo
    if (this.slideSelected === 3) {
      this.geolocationInit();
    }
  }

  async addPhotoToGallery(position) {
    if(this.photos.length<3){
      if(!navigator.onLine){
        const alert = await this.alertController.create({
          header: 'Assenza connessione Internet!',
          subHeader: 'Le foto,anche se inserite, non verrano inviate in caso di assenza di connessione',
          message: 'Si consiglia di scattare le foto con la App del dispositivo e salvarle in memoria. La segnalazione sarà salavata in bozza e le foto potranno essere inserite successivamente quando si avrà una connessione ad Internet',
          buttons: [
                       {
              text: 'Ok',
              handler: () => {
              }
            }
          ]
        });
        await alert.present();
        await alert.onDidDismiss();
      }
      /* replaced with CameraSource.Prompt in photo service
      let role = "";
      if(this.platform.is("desktop")){
        role = "PHOTOS"
      } else{
        const actionSheet = await this.actionSheetController.create({
          header: 'Aggiungi foto',
          buttons: [
            {
              text: 'Fotocamera',
              icon: 'camera-outline',
              role: CameraSource.Camera,
              handler: () => {
              }
            }, {
              text: 'Galleria',
              icon: 'images-outline',
              role: CameraSource.Photos,
              handler: () => {
              }
            }
          ]
        });
        await actionSheet.present();
    
        role = await (await actionSheet.onDidDismiss()).role;
      }
      */
      let capturedPhoto: Photo;
      try {
        capturedPhoto = await this.photoService.addNewToGallery();
      } catch (error) {
        if (!(error instanceof PhotoCancelledError)) {
          console.error('Errore nell\'acquisizione della foto', error);
          const errorAlert = await this.alertController.create({
            header: 'Impossibile aggiungere la foto',
            message: 'Controlla che il browser possa usare fotocamera e foto. Su iPhone: Impostazioni > Safari > Fotocamera > Consenti, poi riprova.',
            buttons: ['Ok']
          });
          await errorAlert.present();
        }
        return;
      }
      if(position!=null){
        this.photos[position]= capturedPhoto;
      }else{
        this.photos.push(capturedPhoto);
      }
      
    }else{
      const toast = await this.toastController.create({
        color: 'dark',
        duration: 2000,
        message: 'Si possono allegare massimo tre foto!',
      });
      await toast.present();      
    }
  }

  async removePhoto(position) {
    const alert = await this.alertController.create({
      header: 'Rimuovere la foto?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
          cssClass: 'secondary',
          handler: () => {}
        },
        {
          text: 'Ok',
          handler: () => {
            this.photos.splice(position,1);
          }
        }
      ]
    });
  
    await alert.present();
  }

  async getGpsPosition(){
    const loading = await this.loadingController.create({ message: 'Rilevamento posizione GPS…' });
    await loading.present();
    let resp;
    try {
      resp = await this.locationService.getPosition();
    } catch (error) {
      console.log('Error getting location', error);
      await loading.dismiss();
      await this.showLocationError(error);
      return;
    }
    await loading.dismiss();

    //patchValue: scrivere su surveyForm.value non persiste, il valore viene ricalcolato a ogni modifica del form
    this.surveyForm.patchValue({
      latitudine: resp.coords.latitude,
      longitudine: resp.coords.longitude,
      quota: resp.coords.altitude||0,
      accuratezza: resp.coords.accuracy||-1,
    });

    this.gpsPositionSetted = true;

    this.surveyPositionVectorSource.clear();
    let surveyPositionFeature = new Feature();
    surveyPositionFeature.setGeometry(new Point(fromLonLat([resp.coords.longitude, resp.coords.latitude])));
    this.surveyPositionVectorSource.addFeature(surveyPositionFeature)

    this.olMapComponentSurvey.centerOn(resp.coords.longitude, resp.coords.latitude);
    this.geolocationInit();

    const toast = await this.toastController.create({
      cssClass:"basic-toast",
      color:"light",
      message: "Posizione GPS acquisita" + (resp.coords.accuracy ? " (precisione " + Math.round(resp.coords.accuracy) + " m)" : ""),
      position: 'top',
      duration: 4000
    });
    toast.present();
  }

  async centerOnGPS(){
    try {
      const resp = await this.locationService.getPosition();
      this.olMapComponentSurvey.centerOn(resp.coords.longitude,resp.coords.latitude);
      this.geolocationInit();
    } catch (error) {
      console.log('Error getting location', error);
      await this.showLocationError(error);
    }
  }

  private async showLocationError(error) {
    const alert = await this.alertController.create({
      header: 'Posizione non disponibile',
      message: this.locationService.messageFor(error),
      buttons: ['Ok']
    });
    await alert.present();
  }

  async getMapPosition(){
    const toast = await this.toastController.create({
      cssClass:"basic-toast",
      color:"light",
      header: 'Posizione della segnalazione',
      message: "Indica sulla mappa la posizione",
      position: 'top',
      buttons: [
       
      ],
      duration: 4000
    });
    toast.present();


    let mapClickCB = (evt)=>{
      // convert coordinate to EPSG-4326
      let coords = transform(evt.coordinate, 'EPSG:3857', 'EPSG:4326');
      this.surveyForm.patchValue({
        latitudine: coords[1],
        longitudine: coords[0],
        quota: 0,
        accuratezza: 1,
      });

      this.gpsPositionSetted = true;

      this.surveyPositionVectorSource.clear();
      let surveyPositionFeature = new Feature();
      
      surveyPositionFeature.setGeometry(new Point(fromLonLat([this.surveyForm.getRawValue()["longitudine"], this.surveyForm.getRawValue()["latitudine"]])));
      this.surveyPositionVectorSource.addFeature(surveyPositionFeature)

      this.olMapComponentSurvey.centerOn(this.surveyForm.getRawValue()["longitudine"],this.surveyForm.getRawValue()["latitudine"]);

      //this.presentToastWithOptions();
      this.map.un('singleclick', mapClickCB);
    };
    this.map.on('singleclick', mapClickCB);
  }

  async editMapPosition(){

    const modal = await this.modalController.create({
      component: CoordsEditPage,
      cssClass: 'coords-edit-css',
      showBackdrop: true,
      componentProps: {
        'latitude': this.surveyForm.getRawValue()["latitudine"],
        'longitude': this.surveyForm.getRawValue()["longitudine"],
        'altitude': this.surveyForm.getRawValue()["quota"],
        'accuracy': this.surveyForm.getRawValue()["accuratezza"],
        'status': this.newsurvey?"new":this.survey["status"]
      }
    });
    let model_inserted = false;
    modal.onDidDismiss().then(async({data,role}) => {
      if (role==="confirm"){
        //ion-input restituisce stringhe: converto in numero accettando anche la virgola decimale
        const toNumber = (v) => (typeof v === "number") ? v : parseFloat(String(v ?? "").replace(",", "."));
        const latitude = toNumber(data.latitude);
        const longitude = toNumber(data.longitude);
        if (!isFinite(latitude) || !isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
          const toast = await this.toastController.create({
            color: "danger",
            message: "Coordinate non valide: latitudine tra -90 e 90, longitudine tra -180 e 180",
            position: "top",
            duration: 4000
          });
          toast.present();
          return;
        }
        const altitude = toNumber(data.altitude);
        const accuracy = toNumber(data.accuracy);
        this.surveyForm.patchValue({
          latitudine: latitude,
          longitudine: longitude,
          quota: isFinite(altitude) ? altitude : 0,
          accuratezza: isFinite(accuracy) ? accuracy : -1,
        });

        this.gpsPositionSetted = true;

        this.surveyPositionVectorSource.clear();
        let surveyPositionFeature = new Feature();
        
        surveyPositionFeature.setGeometry(new Point(fromLonLat([this.surveyForm.getRawValue()["longitudine"], this.surveyForm.getRawValue()["latitudine"]])));
        this.surveyPositionVectorSource.addFeature(surveyPositionFeature)

        this.olMapComponentSurvey.centerOn(this.surveyForm.getRawValue()["longitudine"],this.surveyForm.getRawValue()["latitudine"]);
        
      }
    });
    return await modal.present();
  }

  /**
   * GPS detail data toat
   */

  async presentToastWithOptions() {
    let gps_data = "";
    gps_data+="<p>Latitudine: "+this.surveyForm.getRawValue()["latitudine"];
    gps_data+="<\p><p>Longitudine: "+this.surveyForm.getRawValue()["longitudine"];
    gps_data+="<\p><p>Quota: "+this.surveyForm.getRawValue()["quota"];
    gps_data+=" Accuratezza: "+this.surveyForm.getRawValue()["accuratezza"]+"";
    const toast = await this.toastController.create({
      header: 'Coordinate della segnalazione',
      message: gps_data,
      position: 'top',
      buttons: [
       {
          text: 'Chiudi',
          role: 'cancel',
          handler: () => {
            
          }
        }
      ]
    });
    toast.present();
  }

  /**
   * Geolocation init 
   */

  public async geolocationInit(){
    if (this.geoLocationWatchStarted) {
      return;
    }
    this.geoLocationWatchStarted = true;
    this.geoLocationWatch = await this.locationService.watch((resp) => {
      this.lastcoords = {
        latitude: resp.coords.latitude,
        longitude: resp.coords.longitude,
        altitude: resp.coords.altitude,
        accuracy: resp.coords.accuracy,
        timestamp: resp.timestamp
      };
      //punto blu della posizione attuale (prima usava longitudine/latitudine, campi inesistenti: non compariva mai)
      this.gpsPositionVectorSource.clear();
      const gpsPositionFeature = new Feature();
      gpsPositionFeature.setGeometry(new Point(fromLonLat([this.lastcoords.longitude, this.lastcoords.latitude])));
      this.gpsPositionVectorSource.addFeature(gpsPositionFeature);
    }, (error) => {
      // nessun messaggio qui: l'errore viene spiegato quando l'utente chiede esplicitamente la posizione
      console.log('Posizione live non disponibile', error);
    });
    if (!this.geoLocationWatch) {
      this.geoLocationWatchStarted = false;
    }
  }

  ngOnDestroy() {
    this.locationService.stopWatch(this.geoLocationWatch);
    this.geoLocationWatch = null;
    this.geoLocationWatchStarted = false;
  }

  /**
   * OpenLayers Map Init
   * @param event 
   */

  public onMapReady(event) {
    console.log("Map Ready");
    this.map = event;
    this.addSurveyPositionToMap();
    this.addGPSToMap();

    //https://forum.ionicframework.com/t/generating-a-openlayers-map-as-a-component/161373/4
    setTimeout(()=>{
      this.map.updateSize();
    },500);
  }

  public addSurveyPositionToMap(): void{
    var vector = null;

    var textFill = new Fill({
      color: '#fff',
    });
    var textStroke = new Stroke({
      color: 'rgba(0, 0, 0, 0.6)',
      width: 3,
    });
    
    var iconStyle = new Style({
      image: new Icon(/** @type {olx.style.IconOptions} */ ({
        anchor: [0.5, 0],
        scale: 0.3,
        //anchorOrigin: IconOrigin.BOTTOM_LEFT, 
        //anchorXUnits: IconAnchorUnits.FRACTION,
        //anchorYUnits: IconAnchorUnits.PIXELS,
        opacity: 1,
        src: '../../assets/icon/map_poi.png'
      }))
    });

    function styleFunction(feature, resolution) {
      var style = iconStyle;
      return style;
    }

    vector = new VectorLayer({
      source: this.surveyPositionVectorSource,
      style: styleFunction,
      zIndex: 2
    });

    this.map.addLayer(vector);

  }

  public addGPSToMap(): void{
    var vector = null;
    
    function styleFunction(feature, resolution) {
      var style = new Style({
          image: new Circle({
            radius: 7,
            fill: new Fill({
              color: '#0000AA'
            }),
            stroke: new Stroke({
              color: '#fff',
              width: 3
            })
          })
        });
      return style;
    }

    vector = new VectorLayer({
      source: this.gpsPositionVectorSource,
      style: styleFunction,
      zIndex: 1
    });

    this.map.addLayer(vector);

  }

  switchBaseMap(){
    if(this.baseMap==="WSM"){
      this.olMapComponentSurvey.setMapType("WI");
      this.baseMap="WI";
    }else{
      this.olMapComponentSurvey.setMapType("WSM");
      this.baseMap="WSM";
    }
  }

  async showMapAttributions() {
    const toast = await this.toastController.create({
      message: 'Tiles © <a href="https://services.arcgisonline.com/ArcGIS/' + 'rest/services/World_Imagery/MapServer">ArcGIS</a>',
      duration: 2000,
      color:"light"
    });
    toast.present();
  }

  
}

