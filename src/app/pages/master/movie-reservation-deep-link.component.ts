import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-movie-reservation-deep-link',
  standalone: true,
  template: `<p>Abriendo reserva…</p>`,
})
export class MovieReservationDeepLinkComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  ngOnInit(): void {
    const reservationId = this.route.snapshot.paramMap.get('resourceId') ?? '';
    void this.router.navigate(['/master/movie/history'], {
      queryParams: { reservationId, page: 1, pageSize: 20 },
      replaceUrl: true,
    });
  }
}
