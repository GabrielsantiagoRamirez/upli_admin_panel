import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { SecureMoveMediaService } from '../../core/admin-api/secure-move-media.service';
import { SecureMoveMediaViewerComponent } from './secure-move-media-viewer.component';

describe('SecureMoveMediaViewerComponent', () => {
  const media = {
    metadata: jasmine.createSpy('metadata'),
    download: jasmine.createSpy('download'),
    thumbnail: jasmine.createSpy('thumbnail'),
  };

  beforeEach(() => {
    media.metadata.calls.reset();
    media.download.calls.reset();
    media.thumbnail.calls.reset();
    TestBed.configureTestingModule({
      imports: [SecureMoveMediaViewerComponent],
      providers: [{ provide: SecureMoveMediaService, useValue: media }],
    });
  });

  afterEach(() => TestBed.resetTestingModule());

  it('explica la brecha contractual cuando no recibe un mediaAssetId real', () => {
    const fixture = TestBed.createComponent(SecureMoveMediaViewerComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Vista no disponible por contrato actual');
    expect(media.metadata).not.toHaveBeenCalled();
  });

  it('no descarga automáticamente y usa thumbnail para una imagen permitida', () => {
    media.metadata.and.returnValue(of({
      status: true,
      value: { id: 77, contentType: 'image/jpeg' },
    }));
    media.thumbnail.and.returnValue(of({
      blob: new Blob(['image'], { type: 'image/jpeg' }),
      mime: 'image/jpeg',
    }));
    const createUrl = spyOn(URL, 'createObjectURL').and.returnValue('blob:move-image');
    const revokeUrl = spyOn(URL, 'revokeObjectURL');

    const fixture = TestBed.createComponent(SecureMoveMediaViewerComponent);
    fixture.componentRef.setInput('mediaAssetId', 77);
    fixture.detectChanges();
    expect(media.metadata).not.toHaveBeenCalled();
    expect(media.thumbnail).not.toHaveBeenCalled();

    fixture.componentInstance.load();
    fixture.detectChanges();
    expect(media.metadata).toHaveBeenCalledWith(77);
    expect(media.thumbnail).toHaveBeenCalledWith(77);
    expect(media.download).not.toHaveBeenCalled();
    expect(createUrl).toHaveBeenCalled();
    expect(fixture.componentInstance.state()).toBe('ready');
    expect(fixture.nativeElement.querySelector('img').src).toContain('blob:move-image');

    fixture.componentInstance.close();
    expect(revokeUrl).toHaveBeenCalledWith('blob:move-image');
  });

  it('usa download para PDF, lo aísla en iframe sandbox y revoca al destruir', () => {
    media.metadata.and.returnValue(of({
      status: true,
      value: { id: 88, contentType: 'application/pdf' },
    }));
    media.download.and.returnValue(of({
      blob: new Blob(['pdf'], { type: 'application/pdf' }),
      mime: 'application/pdf',
    }));
    spyOn(URL, 'createObjectURL').and.returnValue('blob:move-pdf');
    const revokeUrl = spyOn(URL, 'revokeObjectURL');

    const fixture = TestBed.createComponent(SecureMoveMediaViewerComponent);
    fixture.componentRef.setInput('mediaAssetId', 88);
    fixture.detectChanges();
    fixture.componentInstance.load();
    fixture.detectChanges();

    const iframe = fixture.nativeElement.querySelector('iframe');
    expect(fixture.componentInstance.state()).toBe('ready');
    expect(iframe).not.toBeNull();
    expect(iframe.hasAttribute('sandbox')).toBeTrue();
    fixture.destroy();
    expect(revokeUrl).toHaveBeenCalledWith('blob:move-pdf');
  });
});
