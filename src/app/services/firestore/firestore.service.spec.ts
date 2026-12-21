import { of, from, throwError } from 'rxjs';

import { SurveysService } from './surveys.service';

// PNG 1x1: image-conversion deve poterla decodificare e ricomprimere
const PNG_1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

class FakeFirestore {
  docs: { [path: string]: any } = {};
  updates: { path: string, data: any }[] = [];
  failUpdate = false;

  doc(path: string) {
    return {
      get: () => of({ id: path.split('/')[1], data: () => this.docs[path] }),
      update: (data: any) => {
        if (this.failUpdate) {
          return Promise.reject(new Error('permission-denied'));
        }
        this.updates.push({ path, data });
        this.docs[path] = { ...this.docs[path], ...data };
        return Promise.resolve();
      },
    };
  }
}

class FakeStorage {
  deleted: string[] = [];
  uploaded: string[] = [];
  missing = new Set<string>();

  ref(path: string) {
    return {
      delete: () => from(this.missing.has(path)
        ? Promise.reject({ code: 'storage/object-not-found' })
        : Promise.resolve().then(() => { this.deleted.push(path); })),
      put: (_blob: any, _metadata: any) => {
        this.uploaded.push(path);
        return Promise.resolve({
          ref: { getDownloadURL: () => Promise.resolve('https://download/' + path) },
          metadata: { fullPath: path },
        });
      },
    };
  }
}

describe('SurveysService', () => {
  let firestore: FakeFirestore;
  let storage: FakeStorage;
  let service: SurveysService;

  beforeEach(() => {
    firestore = new FakeFirestore();
    storage = new FakeStorage();
    const coreFacade: any = { getUser: () => of({ uid: 'manager-uid', email: 'manager@test' }) };
    service = new SurveysService(firestore as any, {} as any, storage as any, coreFacade);
  });

  describe('delete_surveys_document (B1)', () => {
    it('marca cancellata e rimuove le foto dai path salvati, anche se a cancellare e\' il manager e le foto sono png', async () => {
      firestore.docs['surveys/s1'] = {
        user_uid: 'author-uid',
        photo_0_storageuri: 'users_photo/author-uid/s1/0.png',
        photo_1_storageuri: 'users_photo/author-uid/s1/1.jpeg',
        photo_2_storageuri: '',
      };

      await service.delete_surveys_document('s1');

      expect(firestore.docs['surveys/s1'].deleted).toBeTrue();
      expect(storage.deleted).toEqual(['users_photo/author-uid/s1/0.png', 'users_photo/author-uid/s1/1.jpeg']);
    });

    it('una foto gia\' assente non blocca la cancellazione', async () => {
      firestore.docs['surveys/s1'] = { user_uid: 'author-uid', photo_0_storageuri: 'users_photo/author-uid/s1/0.jpeg' };
      storage.missing.add('users_photo/author-uid/s1/0.jpeg');

      await expectAsync(service.delete_surveys_document('s1')).toBeResolved();
      expect(firestore.docs['surveys/s1'].deleted).toBeTrue();
    });

    it('segnalazione senza foto (sent_nophoto): nessuna delete su Storage', async () => {
      firestore.docs['surveys/s1'] = { user_uid: 'author-uid', status: 'sent_nophoto' };

      await service.delete_surveys_document('s1');

      expect(firestore.docs['surveys/s1'].deleted).toBeTrue();
      expect(storage.deleted).toEqual([]);
    });

    it('se la marcatura fallisce le foto non vengono toccate e l\'errore arriva al chiamante', async () => {
      firestore.docs['surveys/s1'] = { user_uid: 'author-uid', photo_0_storageuri: 'users_photo/author-uid/s1/0.jpeg' };
      firestore.failUpdate = true;

      await expectAsync(service.delete_surveys_document('s1')).toBeRejected();
      expect(storage.deleted).toEqual([]);
    });
  });

  describe('update_surveys_document (B3)', () => {
    const photo = { filetype: 'jpeg', webviewPath: PNG_1x1 };

    it('il manager che modifica una segnalazione in revisione non la rimette in "sent" e carica le foto nella cartella dell\'autore', async () => {
      firestore.docs['surveys/s1'] = {
        user_uid: 'author-uid',
        status: 'review',
        photo_0_storageuri: 'users_photo/author-uid/s1/0.jpeg',
        photo_1_storageuri: 'users_photo/author-uid/s1/1.jpeg',
        photo_2_storageuri: 'users_photo/author-uid/s1/2.jpeg',
      };

      await service.update_surveys_document('s1', { localita: 'Nuova' }, [photo, photo]);

      const doc = firestore.docs['surveys/s1'];
      expect(doc.status).toBe('review');
      expect(doc.localita).toBe('Nuova');
      expect(storage.uploaded).toEqual(['users_photo/author-uid/s1/0.jpeg', 'users_photo/author-uid/s1/1.jpeg']);
      expect(doc.photo_0_storageuri).toBe('users_photo/author-uid/s1/0.jpeg');
      expect(doc.photo_2_storageuri).toBe('');
      expect(doc.photo_2_imageurl).toBe('');
      // la terza foto tolta non resta orfana
      expect(storage.deleted).toEqual(['users_photo/author-uid/s1/2.jpeg']);
    });

    it('una segnalazione creata offline passa a "sent" quando le si aggiungono le foto', async () => {
      firestore.docs['surveys/s1'] = { user_uid: 'author-uid', status: 'sent_nophoto' };

      await service.update_surveys_document('s1', { localita: 'X' }, [photo]);

      expect(firestore.docs['surveys/s1'].status).toBe('sent');
      expect(firestore.docs['surveys/s1'].photo_0_imageurl).toBe('https://download/users_photo/author-uid/s1/0.jpeg');
    });

    it('un errore viene propagato al chiamante invece di essere ignorato', async () => {
      firestore.docs['surveys/s1'] = { user_uid: 'author-uid', status: 'sent' };
      firestore.failUpdate = true;

      await expectAsync(service.update_surveys_document('s1', { localita: 'X' }, [photo])).toBeRejected();
    });
  });
});
