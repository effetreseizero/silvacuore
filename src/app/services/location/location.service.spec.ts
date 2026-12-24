import { LocationService, LocationError } from './location.service';

describe('LocationService (web)', () => {
  let service: LocationService;
  // su window isSecureContext e' una proprieta' propria: va ripristinata, non cancellata
  const original = Object.getOwnPropertyDescriptor(window, 'isSecureContext');

  beforeEach(() => {
    service = new LocationService();
  });

  afterEach(() => {
    if (original) {
      Object.defineProperty(window, 'isSecureContext', original);
    }
  });

  function failWith(code: number) {
    spyOn(navigator.geolocation, 'getCurrentPosition').and.callFake((_ok: any, err: any) => err({ code, message: 'x' }));
  }

  it('su http (contesto non sicuro) non chiede nulla al browser e spiega perche\'', async () => {
    Object.defineProperty(window, 'isSecureContext', { get: () => false, configurable: true });
    const spy = spyOn(navigator.geolocation, 'getCurrentPosition');

    const error = await service.getPosition().catch(e => e);

    expect(error instanceof LocationError).toBeTrue();
    expect(error.reason).toBe('insecure');
    expect(spy).not.toHaveBeenCalled();
    expect(service.messageFor(error)).toContain('https');
  });

  it('permesso negato: messaggio con le impostazioni di iPhone', async () => {
    failWith(1);
    const error = await service.getPosition().catch(e => e);
    expect(error.reason).toBe('denied');
    expect(service.messageFor(error)).toContain('Localizzazione');
  });

  it('timeout e posizione non disponibile hanno messaggi propri', async () => {
    failWith(3);
    expect((await service.getPosition().catch(e => e)).reason).toBe('timeout');
    (navigator.geolocation.getCurrentPosition as jasmine.Spy).and.callFake((_ok: any, err: any) => err({ code: 2 }));
    expect((await service.getPosition().catch(e => e)).reason).toBe('unavailable');
  });

  it('chiede la posizione ad alta precisione e la restituisce', async () => {
    const spy = spyOn(navigator.geolocation, 'getCurrentPosition').and.callFake((ok: any) =>
      ok({ coords: { latitude: 46.1, longitude: 11.2, accuracy: 8 }, timestamp: 1 }));

    const position = await service.getPosition();

    expect(position.coords.latitude).toBe(46.1);
    expect(spy.calls.mostRecent().args[2]).toEqual(jasmine.objectContaining({ enableHighAccuracy: true }));
  });

  it('watch: posizioni ed errori arrivano ai callback, stopWatch ferma il watch', async () => {
    let success: any, failure: any;
    spyOn(navigator.geolocation, 'watchPosition').and.callFake((ok: any, err: any) => { success = ok; failure = err; return 7; });
    const clear = spyOn(navigator.geolocation, 'clearWatch');
    const positions = [], errors = [];

    const id = await service.watch(p => positions.push(p), e => errors.push(e));
    success({ coords: { latitude: 1, longitude: 2 }, timestamp: 1 });
    failure({ code: 1 });
    await service.stopWatch(id);

    expect(positions.length).toBe(1);
    expect(errors[0].reason).toBe('denied');
    expect(clear).toHaveBeenCalledWith(7);
  });

  it('watch su http: nessun watch, errore "insecure"', async () => {
    Object.defineProperty(window, 'isSecureContext', { get: () => false, configurable: true });
    const errors = [];
    expect(await service.watch(() => undefined, e => errors.push(e))).toBeNull();
    expect(errors[0].reason).toBe('insecure');
  });
});
