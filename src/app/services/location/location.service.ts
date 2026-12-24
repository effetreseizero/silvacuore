import { Injectable } from '@angular/core';

import { Capacitor } from '@capacitor/core';
import { Geolocation, Position } from '@capacitor/geolocation';

export type LocationErrorReason = 'insecure' | 'denied' | 'unavailable' | 'timeout' | 'unknown';

export class LocationError extends Error {
  constructor(public reason: LocationErrorReason, public cause?: any) {
    super('Posizione non disponibile: ' + reason);
    this.name = 'LocationError';
  }
}

const MESSAGES: { [reason in LocationErrorReason]: string } = {
  insecure: 'La posizione GPS è disponibile solo quando l\'app è aperta in modo sicuro (indirizzo https). ' +
    'Puoi indicare la posizione toccando la mappa o inserendo le coordinate.',
  denied: 'SilvaCuore non ha il permesso di usare la tua posizione. Su iPhone: Impostazioni > Privacy e sicurezza > ' +
    'Localizzazione, attivala e imposta "Siti web di Safari" su "Mentre usi l\'app"; poi in Safari tocca "aA" > ' +
    'Impostazioni sito web > Posizione > Consenti e riprova. In alternativa indica la posizione sulla mappa.',
  unavailable: 'Posizione non disponibile: verifica che la localizzazione del telefono sia attiva e riprova, ' +
    'possibilmente all\'aperto, oppure indica la posizione sulla mappa.',
  timeout: 'Il GPS non ha risposto in tempo. Riprova, possibilmente all\'aperto, oppure indica la posizione sulla mappa.',
  unknown: 'Non è stato possibile rilevare la posizione. Riprova oppure indica la posizione sulla mappa.',
};

/**
 * Posizione GPS con errori comprensibili.
 * Sul web (Safari/PWA su iPhone compresi) il browser chiede il permesso alla prima richiesta, ma SOLO in un
 * contesto sicuro (https o localhost): su http la richiesta fallisce subito senza chiedere nulla.
 */
@Injectable({
  providedIn: 'root'
})
export class LocationService {

  // maximumAge 10 s: accetta una posizione appena rilevata (es. dal watch della mappa) invece di aspettarne una
  // nuova, che con il telefono fermo puo' non arrivare prima del timeout
  private readonly options = { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 };

  public async getPosition(): Promise<Position> {
    this.assertAvailable();
    if (Capacitor.isNativePlatform()) {
      await this.requestNativePermission();
    }
    try {
      return await Geolocation.getCurrentPosition(this.options);
    } catch (error) {
      throw this.toLocationError(error);
    }
  }

  /**
   * Aggiornamenti continui della posizione. Restituisce l'id da passare a stopWatch,
   * oppure null se la posizione non e' disponibile in questo contesto.
   */
  public async watch(onPosition: (position: Position) => void, onError?: (error: LocationError) => void): Promise<string | null> {
    try {
      this.assertAvailable();
    } catch (error) {
      onError?.(error);
      return null;
    }
    return Geolocation.watchPosition(this.options, (position, error) => {
      if (position) {
        onPosition(position);
      } else if (error) {
        onError?.(this.toLocationError(error));
      }
    });
  }

  public async stopWatch(id: string | null): Promise<void> {
    if (id) {
      await Geolocation.clearWatch({ id });
    }
  }

  public messageFor(error: any): string {
    const reason: LocationErrorReason = error instanceof LocationError ? error.reason : 'unknown';
    return MESSAGES[reason];
  }

  private assertAvailable(): void {
    if (Capacitor.isNativePlatform()) {
      return;
    }
    if (!window.isSecureContext) {
      throw new LocationError('insecure');
    }
    if (!('geolocation' in navigator)) {
      throw new LocationError('unavailable');
    }
  }

  private async requestNativePermission(): Promise<void> {
    let status = await Geolocation.checkPermissions();
    if (status.location !== 'granted') {
      status = await Geolocation.requestPermissions();
    }
    if (status.location !== 'granted') {
      throw new LocationError('denied');
    }
  }

  /** GeolocationPositionError: 1 permesso negato, 2 posizione non disponibile, 3 timeout. */
  private toLocationError(error: any): LocationError {
    if (error instanceof LocationError) {
      return error;
    }
    switch (error?.code) {
      case 1: return new LocationError('denied', error);
      case 2: return new LocationError('unavailable', error);
      case 3: return new LocationError('timeout', error);
    }
    if (/denied|permission/i.test(String(error?.message ?? ''))) {
      return new LocationError('denied', error);
    }
    return new LocationError('unknown', error);
  }
}
