import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { getStorage, provideStorage } from '@angular/fire/storage';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { environment } from '../environments/environment';
import { adminAuthInterceptor } from './core/admin-api/admin-auth.interceptor';
import { masterAuthInterceptor } from './core/admin-api/master-auth.interceptor';
import { globalLoadingInterceptor } from './core/global-loading.interceptor';
import { apiEnvelopeInterceptor } from './core/admin-api/api-envelope.interceptor';


export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes,
      withInMemoryScrolling({
        scrollPositionRestoration: "top",
      })),
    provideHttpClient(withInterceptors([
      globalLoadingInterceptor,
      adminAuthInterceptor,
      masterAuthInterceptor,
      apiEnvelopeInterceptor,
    ])),
    provideAnimationsAsync(),
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideStorage(() => getStorage()),
  ]
};
