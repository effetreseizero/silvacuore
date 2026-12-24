import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy } from '@angular/router';

import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule, IonicRouteStrategy } from '@ionic/angular';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';

import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';

//https://www.techiediaries.com/angular-local-json-files/
import { HttpClientModule } from '@angular/common/http';


// https://jsmobiledev.com/article/crud-ionic-firestore
import { firebaseConfig } from './credentials';
import { AngularFireModule } from '@angular/fire/compat';
import { AngularFirestoreModule } from '@angular/fire/compat/firestore';
import { AngularFireDatabaseModule } from '@angular/fire/compat/database';
import { AngularFireAuthModule } from '@angular/fire/compat/auth';
import { USE_EMULATOR as USE_AUTH_EMULATOR } from '@angular/fire/compat/auth';
import { USE_EMULATOR as USE_FIRESTORE_EMULATOR } from '@angular/fire/compat/firestore';
import { USE_EMULATOR as USE_STORAGE_EMULATOR } from '@angular/fire/compat/storage';

//https://dev.to/saviosantos0808/real-time-localization-using-ionic-framework-and-google-spreadsheets-35pe
import { Geolocation } from '@capacitor/geolocation';

//https://medium.com/runic-software/a-simple-guide-to-openlayers-in-angular-b10f6feb3df1
import {HelperPopoverComponent} from './components/helper-popover/helper-popover.component'
import {OlMapComponent} from './components/ol-map/ol-map.component';
import {OlMapComponentSurvey} from './components/ol-map-survey/ol-map-survey.component';
import { ServiceWorkerModule } from '@angular/service-worker';
import { environment } from '../environments/environment';
import { SurveyHelperPopoverComponent } from './components/survey-helper-popover/survey-helper-popover.component';
import { SurveyPreviewPopoverComponent } from './components/survey-preview-popover/survey-preview-popover.component';
import { PrivacyConsentComponent } from './components/privacy-consent/privacy-consent.component';



@NgModule({
    declarations: [
        AppComponent,
        SurveyHelperPopoverComponent,
        HelperPopoverComponent,
        SurveyPreviewPopoverComponent,
        PrivacyConsentComponent,
    ],
    exports: [
    ],
    imports: [
        FormsModule,
        BrowserModule,
        IonicModule.forRoot({
            mode: 'md'
        }),
        AppRoutingModule,
        AngularFireModule.initializeApp(environment.firebaseConfig || firebaseConfig),
        AngularFireDatabaseModule,
        AngularFirestoreModule,
        
        AngularFirestoreModule.enablePersistence(),
        AngularFireAuthModule,
        ServiceWorkerModule.register('ngsw-worker.js', { enabled: environment.production }),
        HttpClientModule
    ],
    providers: [
        { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
        OlMapComponent,
        // Firebase Emulator Suite (solo configurazione "emulator", vedi firebase.emulator.json).
        // Host degli emulatori = host da cui e' aperta l'app: "localhost" sul PC, l'IP del PC da un telefono in LAN.
        { provide: USE_AUTH_EMULATOR, useValue: environment.useEmulators ? ['http://' + location.hostname + ':9099', { disableWarnings: true }] : undefined },
        { provide: USE_FIRESTORE_EMULATOR, useValue: environment.useEmulators ? [location.hostname, 8080] : undefined },
        { provide: USE_STORAGE_EMULATOR, useValue: environment.useEmulators ? [location.hostname, 9199] : undefined },
    ],
    bootstrap: [AppComponent]
})
export class AppModule {}
