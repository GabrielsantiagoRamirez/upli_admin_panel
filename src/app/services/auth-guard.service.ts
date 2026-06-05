import { inject, Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, Route, Router, RouterStateSnapshot, UrlSegment, UrlTree } from '@angular/router';
import { UserService } from './user.service';
import { Observable } from 'rxjs';
import { RolEnum } from '../interfaces/rol-enum';
import { AdminSessionService } from '../core/admin-api/admin-session.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuardService {

  #router = inject(Router);
  #userService = inject(UserService);
  #adminSessionService = inject(AdminSessionService);

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree

  canActivate(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    let url: string = state.url;
    return this.checkUserLogin(next, url);
  }
  canActivateChild(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    return this.canActivate(next, state);
  }
  canDeactivate(
    component: unknown,
    currentRoute: ActivatedRouteSnapshot,
    currentState: RouterStateSnapshot,
    nextState?: RouterStateSnapshot): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    return true;
  }
  canLoad(
    route: Route,
    segments: UrlSegment[]): Observable<boolean> | Promise<boolean> | boolean {
    return this.#adminSessionService.canAccessAdminPanel();
  }

  checkUserLogin(route: ActivatedRouteSnapshot, url: any): boolean {
    if (this.#adminSessionService.canAccessAdminPanel()) {
      return true;
    }

    if (this.getToken(route.data.role)) {
      const user = this.getUser(route.data.role);
      if (route.data.role && user && route.data.role.indexOf(user.role) === -1) {
        this.#router.navigate([this.setRoute(route.data.role)]);
        return false;
      }
      return true;
    }

    this.#router.navigate([this.setRoute(route.data.role)]);
    return false;
  }

  getToken(role: Array<RolEnum>) {
    if (role.some(x => x == RolEnum.Client))
      return this.#userService.validateCustomerToken();
    else if (role.some(x => x == RolEnum.ClubUser))
      return this.#userService.validateStoreUserToken();
    else
      return this.#userService.validateToken();
  }

  getUser(role: Array<RolEnum>) {
    if (role.some(x => x == RolEnum.Client))
      return this.#userService.customer();
    else if (role.some(x => x == RolEnum.ClubUser))
      return this.#userService.clubUser();
    else
      return this.#userService.user();
  }

  setRoute(role: Array<RolEnum>) {
    if (role.some(x => x == RolEnum.Client))
      return 'login';
    else if (role.some(x => x == RolEnum.ClubUser))
      return 'admin/login';
    else
      return 'admin/login';
  }
}
