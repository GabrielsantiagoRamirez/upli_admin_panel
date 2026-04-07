import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { UserService } from '../../services/user.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent {
  constructor(public userService: UserService, private router: Router) {}

  logout() {
    this.userService.deleteCustomer();
    this.userService.deleteStoreUser();
    this.router.navigate(['/']);
  }

  isLoggedIn(): boolean {
    return (
      this.userService.isClientUserLoggedIn() ||
      this.userService.isClubUserLoggedIn()
    );
  }

  getUserName(): string {
    let fullName = '';

    if (this.userService.isClientUserLoggedIn()) {
      fullName = this.userService.customer().name;
    } else if (this.userService.isClubUserLoggedIn()) {
      fullName = this.userService.clubUser().name;
    }

    const [firstName = '', firstLastName = ''] = fullName.split(' ');
    return `${firstName} ${firstLastName}`.trim();
  }

  getUserRole(): string {
    if (this.userService.isClientUserLoggedIn()) return 'Cliente';
    if (this.userService.isClubUserLoggedIn()) return 'Club';
    return '';
  }
  showProfileMenu = false;

  toggleProfileMenu() {
    this.showProfileMenu = !this.showProfileMenu;
    console.log('Menu toggled. Estado:', this.showProfileMenu);
  }
}
