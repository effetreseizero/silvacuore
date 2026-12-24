import { PhotoService, PhotoCancelledError } from './photo.service';

/** Simula la scelta di un file nell'input aperto dal servizio. */
function chooseFile(input: HTMLInputElement, type: string) {
  const transfer = new DataTransfer();
  transfer.items.add(new File(['x'], 'foto', { type }));
  input.files = transfer.files;
  input.dispatchEvent(new Event('change'));
}

describe('PhotoService (web)', () => {
  let service: PhotoService;
  let clicked: HTMLInputElement[];
  let buttons: any[];
  let pressButton: (text: string) => void;

  beforeEach(() => {
    clicked = [];
    // nessun file picker reale: si registra solo quale input viene cliccato
    spyOn(HTMLInputElement.prototype, 'click').and.callFake(function (this: HTMLInputElement) {
      clicked.push(this);
    });

    let dismiss: () => void;
    const fakeActionSheetController: any = {
      create: async (options: any) => {
        buttons = options.buttons;
        return {
          present: async () => undefined,
          onDidDismiss: () => new Promise<void>(resolve => { dismiss = resolve; }),
        };
      },
    };
    // come Ionic: l'handler gira in modo sincrono dentro il tocco, poi l'action sheet si chiude
    pressButton = (text: string) => {
      const button = buttons.find(b => b.text === text);
      if (button.handler) {
        button.handler();
      }
      dismiss();
    };
    service = new PhotoService(fakeActionSheetController);
  });

  afterEach(() => {
    document.querySelectorAll('input[type=file]').forEach(el => el.remove());
  });

  async function openSheet() {
    const result = service.addNewToGallery();
    // attende che l'action sheet sia creato e presentato
    await new Promise(resolve => setTimeout(resolve));
    return result;
  }

  it('"Scatta una foto" clicca l\'input con capture DENTRO il tocco e restituisce la foto', async () => {
    const result = openSheet();
    await new Promise(resolve => setTimeout(resolve));

    const button = buttons.find(b => b.text === 'Scatta una foto');
    button.handler();
    // il click e' gia' avvenuto quando l'handler ritorna: Safari lo considera parte del gesto
    expect(clicked.length).toBe(1);
    expect(clicked[0].getAttribute('capture')).toBe('environment');
    expect(clicked[0].accept).toBe('image/*');

    pressButton('Annulla'); // chiude lo sheet, la selezione resta quella fatta
    chooseFile(clicked[0], 'image/jpeg');

    const photo = await result;
    expect(photo.filetype).toBe('jpeg');
    expect(photo.webviewPath).toMatch(/^blob:/);
    expect(document.body.contains(clicked[0])).toBeFalse();
  });

  it('"Dalla galleria" apre la libreria (senza capture) e riconosce le png', async () => {
    const result = openSheet();
    await new Promise(resolve => setTimeout(resolve));

    pressButton('Dalla galleria');
    expect(clicked[0].hasAttribute('capture')).toBeFalse();
    chooseFile(clicked[0], 'image/png');

    expect((await result).filetype).toBe('png');
  });

  it('chiudere lo sheet con Annulla non apre nulla e segnala l\'annullamento', async () => {
    const result = openSheet();
    await new Promise(resolve => setTimeout(resolve));

    pressButton('Annulla');

    await expectAsync(result).toBeRejectedWithError(PhotoCancelledError);
    expect(clicked.length).toBe(0);
  });

  it('annullare il file picker segnala l\'annullamento', async () => {
    const result = openSheet();
    await new Promise(resolve => setTimeout(resolve));

    pressButton('Dalla galleria');
    clicked[0].dispatchEvent(new Event('cancel'));

    await expectAsync(result).toBeRejectedWithError(PhotoCancelledError);
  });

  it('ogni richiesta usa un input nuovo (un annullamento non blocca la successiva)', async () => {
    const first = service.pickImageFile(false);
    first.catch(() => undefined);
    const second = service.pickImageFile(false);

    expect(clicked.length).toBe(2);
    expect(clicked[0]).not.toBe(clicked[1]);
    chooseFile(clicked[1], 'image/jpeg');
    expect((await second).filetype).toBe('jpeg');
  });
});
