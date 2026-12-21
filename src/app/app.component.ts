import { Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { LoadingComponent } from './components/loading/loading.component';
import { UserService } from './services/user.service';
import { AlertService } from './services/alert.service';
import { routeTransition } from './common/animations';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { LocationService } from './services/locationService';
import { DOCUMENT } from '@angular/common';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    LoadingComponent,
    CommonModule,
    FormsModule
],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  animations: [routeTransition],
})
export class AppComponent {
  #userService = inject(UserService);
  #alertService = inject(AlertService);
  #locationService = inject(LocationService);
  #document = inject(DOCUMENT);
  chatOpen = false;
  notify = computed(() => this.#alertService.notify());
  loadingMessage = computed(() =>
    this.#locationService.isLoadingLocation()
      ? 'Preparando tu experiencia'
      : this.#alertService.loadingMessage()
  );
  loadingEstimate = computed(() =>
    this.#locationService.isLoadingLocation()
      ? 'Tiempo estimado: hasta 10 segundos'
      : this.#alertService.loadingEstimate()
  );
  protected route = inject(ActivatedRoute);
  inputMessage = '';
  userMessage = '';
  showHeader = false;
  showFooter = true;
  isAdminRoute = false;
  constructor(private router: Router) {
    if (this.#userService.validateToken()) this.#userService.isLogged.set(true);
    if (this.#userService.validateCustomerToken())
      this.#userService.isCustomerLogged.set(true);
    if (this.#userService.validateStoreUserToken())
      this.#userService.isClubUserLogged.set(true);

    this.updateChrome(this.router.url);

    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event: any) => this.updateChrome(event.urlAfterRedirects ?? event.url));

    effect((onCleanup) => {
      if (this.notify()?.status && !this.notify()?.actionLabel) {
        const timer = setTimeout(() => this.closeNotify(), 4000);
        onCleanup(() => clearTimeout(timer));
      }
    });
  }
  isLoading() {
    return this.#locationService.isLoadingLocation() || this.#alertService.isLoading();
  }
  closeNotify = () =>
    this.#alertService.notify.update((x) => ({ ...x, status: false }));

  onNotifyBackdropClick(event: MouseEvent) {
    if ((event.target as HTMLElement).closest('.notify-action')) return;
    this.closeNotify();
  }

  runNotifyAction(event: MouseEvent) {
    event.stopPropagation();
    this.#alertService.runNotifyAction();
  }
  toggleChat() {
    this.chatOpen = !this.chatOpen;
  }
  sendMessage(event: Event) {
    event.preventDefault();
    if (this.inputMessage.trim()) {
      this.userMessage = this.inputMessage;
      this.inputMessage = '';
    }
  }

  private updateChrome(url: string) {
    this.isAdminRoute =
      url.includes('/admin') ||
      url.includes('/owner') ||
      url.includes('/staff') ||
      url.includes('/login') ||
      url.includes('/register-business') ||
      url.includes('/recover-password');
    const isAdminLogin =
      url.includes('/login') ||
      url.includes('/register-business') ||
      url.includes('/recover-password');
    this.#document.body.classList.toggle('ciervo-admin-route', this.isAdminRoute);
    this.#document.body.classList.toggle('ciervo-admin-login-route', isAdminLogin);
    this.showHeader = !this.isAdminRoute;

    if (this.isAdminRoute) {
      this.showFooter = false;
      return;
    }

    let route = this.route;
    while (route.firstChild) {
      route = route.firstChild;
    }
    this.showFooter = route.snapshot.data['showFooter'] !== false;
  }
}
