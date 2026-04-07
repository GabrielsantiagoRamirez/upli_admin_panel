import { Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { FooterComponent } from './components/footer/footer.component';
import { HeaderComponent } from './components/header/header.component';
import { LoadingComponent } from './components/loading/loading.component';
import { UserService } from './services/user.service';
import { AlertService } from './services/alert.service';
import { routeTransition } from './common/animations';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { FooterAdminComponent } from "./components/footer-admin/footer-admin.component";
import { LocationService } from './services/locationService';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    FooterComponent,
    HeaderComponent,
    LoadingComponent,
    CommonModule,
    FormsModule,
    FooterAdminComponent
],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  animations: [routeTransition],
})
export class AppComponent {
  #userService = inject(UserService);
  #alertService = inject(AlertService);
  chatOpen = false;
  notify = computed(() => this.#alertService.notify());
  protected route = inject(ActivatedRoute);
  inputMessage = '';
  userMessage = '';
  showHeader = true;
  showFooter = true;
  constructor(private router: Router, private locationService: LocationService) {
    if (this.#userService.validateToken()) this.#userService.isLogged.set(true);
    if (this.#userService.validateCustomerToken())
      this.#userService.isCustomerLogged.set(true);
    if (this.#userService.validateStoreUserToken())
      this.#userService.isClubUserLogged.set(true);

    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        this.showHeader = !event.url.includes('/club-profile');
        this.showHeader = !event.url.includes('/club');
        
      });

    effect((onCleanup) => {
      if (this.notify()?.status) {
        const timer = setTimeout(() => this.closeNotify(), 4000);
        onCleanup(() => clearTimeout(timer));
      }
    });

    this.router.events
    .pipe(filter((e) => e instanceof NavigationEnd))
    .subscribe(() => {
      let route = this.route;
      while (route.firstChild) {
        route = route.firstChild;
      }
      this.showFooter = route.snapshot.data['showFooter'] !== false;
    });
  }
  isLoading() {
    return this.locationService.isLoadingLocation();
  }
  closeNotify = () =>
    this.#alertService.notify.update((x) => ({ ...x, status: false }));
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
}
