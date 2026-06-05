import { Component, inject, OnInit, signal } from '@angular/core';
import { AlertService } from '../../../services/alert.service';
import { Club } from '../../../interfaces/club';
import { categories } from '../../../common/constants';
import { StorageService } from '../../../services/storage.service';
import { NgOptimizedImage, CommonModule } from '@angular/common';
import { CategoryPipe } from '../../../common/category.pipe';
import { StatusEnum } from '../../../interfaces/status-enum';
import { FormsModule } from '@angular/forms';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';

@Component({
  selector: 'app-club-list',
  imports: [CommonModule, FormsModule, NgOptimizedImage, CategoryPipe],
  templateUrl: './club-list.component.html',
  styleUrl: './club-list.component.scss'
})
export class ClubListComponent implements OnInit {

  #alertService = inject(AlertService);
  #adminBusinessesService = inject(AdminBusinessesService);
  #adminSessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #apiErrorService = inject(ApiErrorService);
  #storageService = inject(StorageService);

  protected clubList = signal<Club[]>([]);
  protected clubListFiltered = signal<Club[]>([]);
  protected categories = signal(categories);
  private storageBasePathImages = 'clubs/images/';
  protected storageBasePathDocuments = 'clubs/documents/';
  loading = signal<boolean>(false);
  error = signal<string>('');
  usingLegacyListEndpoint = signal<boolean>(false);
  selectedBusinessId = '';
  businessPayload = {
    name: '',
    description: '',
  };

  isSuperAdmin = () => this.#adminSessionService.isSuperAdmin();

  ngOnInit(): void {
    this.getBusinesses();
  }

  getBusinesses() {
    this.loading.set(true);
    this.error.set('');

    if (!this.#adminSessionService.isSuperAdmin()) {
      const businessId = this.#businessContext.activeBusinessId();
      if (!businessId) {
        this.loading.set(false);
        this.error.set('No se encontro un negocio asociado a la sesion.');
        return;
      }

      this.usingLegacyListEndpoint.set(false);
      this.#adminBusinessesService.getBusinessById(businessId).subscribe({
        next: (data) => {
          const result = this.extractData(data) as Club | null;
          this.loading.set(false);
          const businesses = result ? [result] : [];
          this.clubList.set(businesses);
          this.clubListFiltered.set(businesses);
        },
        error: (ex) => {
          this.loading.set(false);
          const msg = this.#apiErrorService.getErrorMessage(ex);
          this.error.set(msg);
          this.#alertService.displayError(msg);
        }
      });
      return;
    }

    this.usingLegacyListEndpoint.set(false);
    this.#adminBusinessesService.getBusinesses().subscribe({
      next: (data) => {
        let result = this.extractData(data);
        this.loading.set(false);
        const businesses = (result ?? []) as Club[];
        this.clubList.set(businesses);
        this.clubListFiltered.set(businesses);
      },
      error: (ex) => {
        this.loading.set(false);
        const msg = this.#apiErrorService.getErrorMessage(ex);
        this.error.set(msg);
        this.#alertService.displayError(msg);
      }
    });
  }

  getCDNImage = (id: number) => this.#storageService.getFileByPath(this.storageBasePathImages + id.toString()!);

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    target.src = 'logo.png';
  }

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
    this.loading.set(true);
    const payload = { statusId: StatusEnum.Enabled };
    this.#adminBusinessesService.updateStatus(club.id!, payload).subscribe({
      next: (data) => {
        this.loading.set(false);
        this.clubList.set(this.clubList().map(x => x.id === club.id ? { ...x, statusId: StatusEnum.Enabled } : x));
        this.clubListFiltered.set(this.clubListFiltered().map(x => x.id === club.id ? { ...x, statusId: StatusEnum.Enabled } : x));
        this.#alertService.displaySuccess('Estado actualizado correctamente.');
      },
      error: (ex) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

  createBusiness() {
    this.loading.set(true);
    this.#adminBusinessesService.createBusiness({ ...this.businessPayload }).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Solicitud de creacion enviada.');
      },
      error: (ex) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

  updateBusiness() {
    if (!this.selectedBusinessId) return;
    this.loading.set(true);
    this.#adminBusinessesService
      .updateBusiness(this.selectedBusinessId, { ...this.businessPayload })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.#alertService.displaySuccess('Solicitud de actualizacion enviada.');
        },
        error: (ex) => {
          this.loading.set(false);
          this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
        }
      });
  }

  toggleHighlight(club: Club, highlighted: boolean) {
    this.loading.set(true);
    this.#adminBusinessesService.highlightBusiness(club.id!, highlighted).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess(
          highlighted ? 'Negocio marcado como destacado.' : 'Negocio retirado de destacados.'
        );
      },
      error: (ex) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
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

  private extractData(response: { value?: unknown; data?: unknown } | null): unknown {
    if (!response) return null;
    return response.value ?? response.data ?? null;
  }

}
