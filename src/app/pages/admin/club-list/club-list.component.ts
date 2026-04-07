import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { AlertService } from '../../../services/alert.service';
import { UserService } from '../../../services/user.service';
import { Club } from '../../../interfaces/club';
import { categories } from '../../../common/constants';
import { ClubService } from '../../../services/club.service';
import { StorageService } from '../../../services/storage.service';
import { NgOptimizedImage } from '@angular/common';
import { CategoryPipe } from '../../../common/category.pipe';
import { StatusEnum } from '../../../interfaces/status-enum';

@Component({
  selector: 'app-club-list',
  imports: [NgOptimizedImage, CategoryPipe],
  templateUrl: './club-list.component.html',
  styleUrl: './club-list.component.scss'
})
export class ClubListComponent implements OnInit {

  #alertService = inject(AlertService);
  #userService = inject(UserService);
  #clubService = inject(ClubService);
  #storageService = inject(StorageService);

  protected clubList = signal<Club[]>([]);
  protected clubListFiltered = signal<Club[]>([]);
  protected categories = signal(categories);
  private storageBasePathImages = 'clubs/images/';
  protected storageBasePathDocuments = 'clubs/documents/';

  user = computed(() => this.#userService.user());

  ngOnInit(): void {
    this.getClubs();
  }

  getClubs() {
    this.#alertService.loadingStatus(true);
    this.#clubService.getAll().subscribe({
      next: (data) => {
        let result = this.#alertService.finishRequest(data);
        if (result) {
          this.clubList.set(result);
          this.clubListFiltered.set(result);
        }
      },
      error: (ex) => this.#alertService.displayError(ex.message)
    })
  }

  getCDNImage = (id: number) => this.#storageService.getFileByPath(this.storageBasePathImages + id.toString()!);

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    target.src = 'logo.png';
  }

  logout = () => this.#userService.deleteUser();

  filterClubs = (event: any) => {
    const value = event.target.value.toLowerCase();
    this.clubListFiltered.set(
      this.clubList()?.filter(x =>
        x.name?.toLowerCase().includes(value)
        || x.description?.toLowerCase().includes(value)
        || x.country?.toLowerCase().includes(value)
        || x.city?.toLowerCase().includes(value)
        || x.state?.toLowerCase().includes(value)
        || x.id?.toString().toLowerCase().includes(value)
      )
    );
  }

  filterByCategory(event: any) {
    const categoryId = event.target.value;
    this.clubListFiltered.set(categoryId === '0'
      ? this.clubList()
      : this.clubList().filter(club => club.category?.toString() === categoryId));
  }

  updateClubStatus(club: Club) {
    let clubCopy = { ...club };
    clubCopy.statusId = StatusEnum.Enabled;
    this.#alertService.loadingStatus(true);
    this.#clubService.updateAdmin(clubCopy).subscribe({
      next: (data) => {
        let result = this.#alertService.finishRequest(data);
        if (result) {
          this.clubList.set(this.clubList().map(x => x.id === club.id ? result : x));
          this.#alertService.displaySuccess('El club ha sido activado correctamente.');
        }
      },
      error: (ex) => this.#alertService.displayError(ex.message)
    })
  }

  documentDownload(club: Club) {
    this.#alertService.loadingStatus(true);
    const filePath = `${this.storageBasePathDocuments}${club.id}`; // Ruta del archivo en Firebase Storage

    this.#storageService.downloadFile(filePath).then((url: string) => {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.download = `${club.name || 'document'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.#alertService.displaySuccess('El archivo se ha descargado correctamente.');
    }).catch((error) => {
      this.#alertService.displayError('Error al descargar el archivo: ' + error.message);
    });

  }

}