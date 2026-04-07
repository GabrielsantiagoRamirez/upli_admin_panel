import { Component, computed, inject } from '@angular/core';
import { UserService } from '../../services/user.service';
import { LoginComponent } from "./login/login.component";
import { ClubListComponent } from "./club-list/club-list.component";

@Component({
  selector: 'app-admin',
  imports: [LoginComponent, ClubListComponent],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss'
})
export default class AdminComponent {

  #userService = inject(UserService);
  protected isUserLogged = computed(() => this.#userService.isLogged());
  protected user = computed(() => this.#userService.user());

}