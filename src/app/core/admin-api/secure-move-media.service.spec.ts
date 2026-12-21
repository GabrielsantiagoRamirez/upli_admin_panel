import { HttpHeaders, HttpResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SecureMoveMediaService, validateMoveMediaBlob } from './secure-move-media.service';

describe('SecureMoveMediaService', () => {
  let service: SecureMoveMediaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SecureMoveMediaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta metadata, download y thumbnail por mediaAssetId', () => {
    service.metadata(41).subscribe();
    http.expectOne(request => request.url.endsWith('/api/media/41')).flush({
      status: true,
      value: { id: 41, contentType: 'image/png' },
    });

    service.download(41).subscribe(result => expect(result.mime).toBe('image/png'));
    http.expectOne(request => request.url.endsWith('/api/media/41/download')).flush(
      new Blob(['image'], { type: 'image/png' }),
      { headers: { 'Content-Type': 'image/png' } },
    );

    service.thumbnail(41).subscribe(result => expect(result.mime).toBe('image/png'));
    http.expectOne(request => request.url.endsWith('/api/media/41/thumbnail')).flush(
      new Blob(['thumb'], { type: 'image/png' }),
      { headers: { 'Content-Type': 'image/png' } },
    );
  });

  it('acepta solo imágenes allowlist y PDF', () => {
    const pdf = validateMoveMediaBlob(new HttpResponse({
      body: new Blob(['pdf'], { type: 'application/pdf' }),
      headers: new HttpHeaders({ 'Content-Type': 'application/pdf; charset=binary' }),
    }));
    expect(pdf.mime).toBe('application/pdf');

    expect(() => validateMoveMediaBlob(new HttpResponse({
      body: new Blob(['svg'], { type: 'image/svg+xml' }),
      headers: new HttpHeaders({ 'Content-Type': 'image/svg+xml' }),
    }))).toThrowError('MOVE_MEDIA_MIME_NOT_ALLOWED');
  });

  it('rechaza IDs inválidos antes de crear una petición', () => {
    expect(() => service.download(0)).toThrowError(TypeError);
    http.expectNone(() => true);
  });
});
