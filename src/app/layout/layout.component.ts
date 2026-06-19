import {
  Component,
  computed,
  inject,
  OnInit,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { ClubService } from '../../app/services/club.service';
import { Club } from '../interfaces/club';
import { AlertService } from '../services/alert.service';
import { UserService } from '../services/user.service';
import { CardComponent } from '../components/card/card.component';
import { Router } from '@angular/router';
import { ModalComponent } from '../components/modal/modal.component';
import { ClubFormComponent } from '../pages/club-profile/club-form/club-form.component';
import { Manage } from '../interfaces/manage';
import { StorageComponent } from '../pages/club-profile/storage/storage.component';
import { StatusEnum } from '../interfaces/status-enum';
import { CommonModule } from '@angular/common';
import { HostListener } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BusinessCategoryService } from '../services/business-category.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CardComponent,
    ModalComponent,
    ClubFormComponent,
    StorageComponent,
    CommonModule,
    RouterOutlet,
  ],

  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss'],
})
export class LayoutComponent {
  #clubService = inject(ClubService);
  #alertService = inject(AlertService);
  #userService = inject(UserService);
  #router = inject(Router);
  #businessCategoryService = inject(BusinessCategoryService);
  protected clubList = signal<Club[]>([]);
  protected clubListFiltered = signal<Club[]>([]);
  user = computed(() => this.#userService.clubUser());

  protected categories = this.#businessCategoryService.categories;

  clubSelected = signal<Club | undefined>(undefined);

  formModal = signal<boolean>(false);
  formModalTemplate = viewChild.required<TemplateRef<any>>('formTemplate');

  storageModal = signal<boolean>(false);
  storageModalTemplate =
    viewChild.required<TemplateRef<any>>('storageTemplate');

  constructor(private router: Router) {}

  navigateTo(path: string) {
    this.router.navigate([path]);
  }

  ngOnInit() {

    this.#businessCategoryService.load().subscribe();
    this.getClubList();

    console.log('Usuario actual en ClubProfile:', this.user());
    this.getClubList();
  }

  getClubList() {
    this.#alertService.loadingStatus(true);
    this.#clubService.getAllByUser(this.#userService.clubUser().id).subscribe({
      next: (data) => {
        let result = this.#alertService.finishRequest(data);
        if (result) {
          this.clubList.set(result);
          this.clubListFiltered.set(result);
        }
      },
      error: (ex) => this.#alertService.displayError(ex.message),
    });
  }

  logout = () => {
    this.#userService.deleteStoreUser();
    this.#router.navigate(['/club-login']);
  };

  filterClubs = (event: any) => {
    const value = event.target.value.toLowerCase();
    this.clubListFiltered.set(
      this.clubList()?.filter(
        (x) =>
          x.name?.toLowerCase().includes(value) ||
          x.description?.toLowerCase().includes(value) ||
          x.country?.toLowerCase().includes(value) ||
          x.city?.toLowerCase().includes(value) ||
          x.state?.toLowerCase().includes(value) ||
          x.id?.toString().toLowerCase().includes(value)
      )
    );
  };

  filterByCategory(event: any) {
    const categoryId = event.target.value;
    this.clubListFiltered.set(
      categoryId === '0'
        ? this.clubList()
        : this.clubList().filter(
            (club) => club.category?.toString() === categoryId
          )
    );
  }

  openCloseFormModal = () => this.formModal.update((x) => !x);

  openUpdateFormModal(club: Club) {
    this.clubSelected.set(club);
    this.openCloseFormModal();
  }

  closeFormModal() {
    this.clubSelected.set(undefined);
    this.openCloseFormModal();
  }

  openCloseStorageModal = () => this.storageModal.update((x) => !x);

  openUpdateStorageModal(club: Club) {
    this.clubSelected.set(club);
    this.openCloseStorageModal();
  }

  closeStorageModal() {
    this.clubSelected.set(undefined);
    this.openCloseStorageModal();
  }

  submit = (club: Club) =>
    club.id == 0 || !club.id ? this.addClub(club) : this.updateClub(club);

  addClub(club: Club) {
    this.#alertService.loadingStatus(true);
    club.statusId = StatusEnum.Created;
    const newClub: Manage = {
      id: 0,
      clubUserId: this.user().id,
      club: club,
    };
    this.#clubService.addManage(newClub).subscribe({
      next: (data) => {
        let result = this.#alertService.finishRequest(data, true);
        if (result) {
          let productsListAux = [result, ...this.clubList()];
          this.clubList.set(productsListAux);
          this.clubListFiltered.set(productsListAux);
          this.openUpdateStorageModal(club);
        }
      },
      error: (ex) => this.#alertService.displayError(ex.message),
    });
  }

  updateClub(club: Club) {
    this.#alertService.loadingStatus(true);
    this.#clubService.update(club).subscribe({
      next: (data) => {
        let result = this.#alertService.finishRequest(data, true);
        if (result) {
          this.clubSelected.set(result);
          this.clubList.update((x) =>
            x.map((y) => (y.id === result.id ? result : y))
          );
          this.clubListFiltered.update((x) =>
            x?.map((y) => (y.id === result.id ? result : y))
          );
        }
      },
      error: (ex) => this.#alertService.displayError(ex.message),
    });
  }

  sidebarCollapsed = false;

  toggleSidebar() {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  showProfileMenu = false;

  toggleProfileMenu() {
    this.showProfileMenu = !this.showProfileMenu;
    console.log('Menu toggled. Estado:', this.showProfileMenu);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    const clickedInside = target.closest('.profile-wrapper');
    if (!clickedInside) {
      this.showProfileMenu = false;
    }
  }
}
