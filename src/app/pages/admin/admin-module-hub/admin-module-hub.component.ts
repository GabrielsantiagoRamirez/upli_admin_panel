import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';
import { ADMIN_MODULE_HUBS } from './admin-module-hub.config';

@Component({
  selector: 'app-admin-module-hub',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './admin-module-hub.component.html',
  styleUrl: './admin-module-hub.component.scss',
})
export class AdminModuleHubComponent {
  #route = inject(ActivatedRoute);

  readonly hubId = toSignal(
    this.#route.paramMap.pipe(map(params => params.get('hubId') ?? '')),
    { initialValue: '' },
  );

  readonly hub = computed(() => ADMIN_MODULE_HUBS[this.hubId()] ?? null);
}
