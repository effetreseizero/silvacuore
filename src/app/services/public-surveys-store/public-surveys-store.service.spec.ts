import { of, throwError } from 'rxjs';

import { PublicSurveysStore } from './public-surveys-store.service';

const PATH = 'public_surveys/public_surveys.geojson';

function feature(id: string) {
  return { type: 'Feature', properties: { id, localita: id }, geometry: { type: 'Point', coordinates: [11, 46] } };
}

class FakeStorage {
  file: any = null;               // contenuto attuale del GeoJSON, null = file inesistente
  downloadError: any = null;      // errore simulato su getDownloadURL
  uploads: any[] = [];

  ref(path: string) {
    expect(path).toBe(PATH);
    return {
      getDownloadURL: () => {
        if (this.downloadError) {
          return throwError(this.downloadError);
        }
        if (this.file === null) {
          return throwError({ code: 'storage/object-not-found' });
        }
        return of('https://download/geojson');
      },
      put: async (blob: Blob, metadata: any) => {
        const geojson = JSON.parse(await blob.text());
        this.uploads.push({ geojson, metadata });
        this.file = geojson;
        return {};
      },
    };
  }
}

describe('PublicSurveysStore (B4)', () => {
  let storage: FakeStorage;
  let statusUpdates: any[];
  let surveysService: any;
  let httpClient: any;

  function createStore() {
    return new PublicSurveysStore(storage as any, httpClient, surveysService);
  }

  beforeEach(() => {
    storage = new FakeStorage();
    statusUpdates = [];
    // restituisce sempre una copia di quello che c'e' "sul server"
    httpClient = { get: () => of(JSON.parse(JSON.stringify(storage.file))) };
    surveysService = {
      read_surveys_document: (id: string) => of({
        id,
        data: () => ({ localita: 'Bosco ' + id, data_ora_osservazione: '2026-12-01T10:00:00Z', latitudine: 46.1, longitudine: 11.2 }),
      }),
      update_surveys_status: (id: string, data: any) => { statusUpdates.push({ id, ...data }); return Promise.resolve(); },
    };
  });

  it('se il download del GeoJSON fallisce non sovrascrive il file e non cambia lo stato', async () => {
    storage.file = { type: 'FeatureCollection', features: [feature('a'), feature('b')] };
    storage.downloadError = { code: 'storage/retry-limit-exceeded' };
    const store = createStore();
    await store.ready$;

    await expectAsync(store.addPublicSurvey('c')).toBeRejected();

    expect(storage.uploads.length).toBe(0);
    expect(statusUpdates.length).toBe(0);
  });

  it('usa la versione attuale del file, non quella letta all\'avvio', async () => {
    storage.file = { type: 'FeatureCollection', features: [feature('a')] };
    const store = createStore();
    await store.ready$;
    // un altro manager pubblica dopo l'avvio
    storage.file = { type: 'FeatureCollection', features: [feature('b'), feature('a')] };

    await store.addPublicSurvey('c');

    expect(storage.file.features.map(f => f.properties.id)).toEqual(['c', 'b', 'a']);
    expect(statusUpdates).toEqual([{ id: 'c', status: 'public' }]);
  });

  it('crea il file solo quando non esiste ancora', async () => {
    const store = createStore();
    await store.ready$;

    await store.addPublicSurvey('c');

    expect(storage.file.features.map(f => f.properties.id)).toEqual(['c']);
    expect(storage.file.features[0].geometry.coordinates).toEqual([11.2, 46.1]);
  });

  it('ripubblicare non duplica la feature', async () => {
    storage.file = { type: 'FeatureCollection', features: [feature('a'), feature('c')] };
    const store = createStore();

    await store.addPublicSurvey('c');

    expect(storage.file.features.map(f => f.properties.id)).toEqual(['c', 'a']);
  });

  it('ritiro: toglie solo la feature indicata e aggiorna lo stato', async () => {
    storage.file = { type: 'FeatureCollection', features: [feature('a'), feature('b')] };
    const store = createStore();

    await store.removePublicSurvey('a', 'archive');

    expect(storage.file.features.map(f => f.properties.id)).toEqual(['b']);
    expect(storage.uploads[0].metadata.cacheControl).toBe('no-cache');
    expect(statusUpdates).toEqual([{ id: 'a', status: 'archive' }]);
  });

  it('operazioni ravvicinate dallo stesso client non si sovrascrivono', async () => {
    storage.file = { type: 'FeatureCollection', features: [] };
    const store = createStore();

    await Promise.all([store.addPublicSurvey('x'), store.addPublicSurvey('y')]);

    expect(storage.file.features.map(f => f.properties.id).sort()).toEqual(['x', 'y']);
  });
});
