import { Injectable, signal } from '@angular/core';
import { LoginResponse } from '../interfaces/login-response';
import { Button } from '../interfaces/button';
import { HttpHeaders } from '@angular/common/http';

const initialValue: LoginResponse = {
  id: 0,
  name: '',
  authToken: '',
  expiresIn: undefined,
  role: 0,
};

@Injectable({
  providedIn: 'root',
})
export class UserService {
  isLogged = signal(false);
  isClubUserLogged = signal(false);
  isCustomerLogged = signal(false);
  user = signal<LoginResponse>(initialValue);
  customer = signal<LoginResponse>(initialValue);
  clubUser = signal<LoginResponse>(initialValue);
  clubUserButtons = signal<Button[]>([]);

  clubUserButtonList: Button[] = [
    // {
    //   id: 101,
    //   name: 'Usuarios',
    //   routerLink: '/store-users',
    //   icon: '',
    //   roles: [RolEnum.StoreAdmin]
    // },
    // {
    //   id: 201,
    //   name: 'Mis Productos',
    //   routerLink: '/store-products',
    //   icon: '',
    //   roles: [RolEnum.StoreAdmin]
    // },
    // {
    //   id: 202,
    //   name: 'Pedidos',
    //   routerLink: '/store-orders',
    //   icon: '',
    //   roles: [RolEnum.StoreAdmin, RolEnum.StoreUser]
    // }
  ];



  validateToken() {
    const user = JSON.parse(localStorage.getItem('user')!);
    this.user.set(user);
    return user ? true : false;
  }

  validateStoreUserToken() {
    const user = JSON.parse(localStorage.getItem('clubUser')!);
    this.clubUser.set(user);

    if (user)
      this.clubUserButtons.set(
        this.clubUserButtonList.filter((x) => x.roles.includes(user.role))
      );

    return user ? true : false;
  }

  validateCustomerToken() {
    const user = JSON.parse(localStorage.getItem('customer')!);
    this.customer.set(user);
    return user ? true : false;
  }

  setUser(usuario: LoginResponse) {
    localStorage.setItem('user', JSON.stringify(usuario));
    this.isLogged.set(true);
    this.user.set(usuario);
  }

  setStoreUser(usuario: LoginResponse) {
    localStorage.setItem('clubUser', JSON.stringify(usuario));
    this.isClubUserLogged.set(true);
    this.clubUser.set(usuario);
  }

  setCustomer(usuario: LoginResponse) {
    localStorage.setItem('customer', JSON.stringify(usuario));
    this.customer.set(usuario);
    this.isCustomerLogged.set(true);
  }

  deleteUser() {
    localStorage.removeItem('user');
    this.isLogged.set(false);
    this.user.set(initialValue);
  }

  deleteStoreUser() {
    localStorage.removeItem('clubUser');
    this.isClubUserLogged.set(false);
    this.clubUser.set(initialValue);
  }

  deleteCustomer() {
    localStorage.removeItem('customer');
    this.isCustomerLogged.set(false);
    this.customer.set(initialValue);
  }

  getHeaders = () =>
    new HttpHeaders()
      .append('Content-Type', 'application/json')
      .append('Authorization', `Bearer ${this.user().authToken}`);

  getHeadersCustomer = () =>
    new HttpHeaders()
      .append('Content-Type', 'application/json')
      .append('Authorization', `Bearer ${this.customer().authToken}`);

  getHeadersClubUser = () =>
    new HttpHeaders()
      .append('Content-Type', 'application/json')
      .append('Authorization', `Bearer ${this.clubUser().authToken}`);

  isClubUserLoggedIn(): boolean {
    const user = this.clubUser();
    return !!user && !!user.authToken;
  }

  isClientUserLoggedIn(): boolean {
    const user = this.customer();
    return !!user && !!user.authToken;
  }
}
