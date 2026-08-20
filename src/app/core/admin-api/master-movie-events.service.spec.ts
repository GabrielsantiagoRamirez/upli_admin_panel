import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MasterMovieEventsService } from './master-movie-events.service';
import { MasterMovieService } from './master-movie.service';

describe('MasterMovieEventsService', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('deduplica eventos y conserva cursor incremental', () => {
    const api = jasmine.createSpyObj<MasterMovieService>('MasterMovieService', ['events']);
    api.events.and.returnValue(of({
      status: true,
      value: {
        nextCursor: 8,
        hasMore: false,
        items: [
          { cursor: 7, type: 'ReservationUpdated', createdAt: '' },
          { cursor: 7, type: 'ReservationUpdated', createdAt: '' },
          { cursor: 8, type: 'AdmissionConsumed', createdAt: '' },
        ],
      },
    }));
    TestBed.configureTestingModule({ providers: [
      MasterMovieEventsService,
      { provide: MasterMovieService, useValue: api },
    ] });
    const service = TestBed.inject(MasterMovieEventsService);
    service.start();
    expect(service.events().map(event => event.cursor)).toEqual([7, 8]);
    expect(service.cursor()).toBe(8);
    service.stop();
  });

  it('aplica backoff antes de reconectar', fakeAsync(() => {
    const api = jasmine.createSpyObj<MasterMovieService>('MasterMovieService', ['events']);
    api.events.and.returnValues(
      throwError(() => new Error('temporal')),
      of({ status: true, value: { nextCursor: 0, hasMore: false, items: [] } })
    );
    TestBed.configureTestingModule({ providers: [
      MasterMovieEventsService,
      { provide: MasterMovieService, useValue: api },
    ] });
    const service = TestBed.inject(MasterMovieEventsService);
    service.start();
    tick(999);
    expect(api.events).toHaveBeenCalledTimes(1);
    tick(1);
    expect(api.events).toHaveBeenCalledTimes(2);
    service.stop();
  }));

  it('reanuda polling Movie desde el cursor guardado', () => {
    sessionStorage.setItem('ciervo_movie_event_cursor', '21');
    const api = jasmine.createSpyObj<MasterMovieService>('MasterMovieService', ['events']);
    api.events.and.returnValue(of({ status: true, value: { nextCursor: 21, hasMore: false, items: [] } }));
    TestBed.configureTestingModule({ providers: [
      MasterMovieEventsService,
      { provide: MasterMovieService, useValue: api },
    ] });
    const service = TestBed.inject(MasterMovieEventsService);
    service.start();

    expect(api.events).toHaveBeenCalledWith(21, 100);
    service.stop();
  });
});
