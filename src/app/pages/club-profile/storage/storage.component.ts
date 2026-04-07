import { Component, inject, input } from '@angular/core';
import { Club } from '../../../interfaces/club';
import { AlertService } from '../../../services/alert.service';
import { StorageService } from '../../../services/storage.service';
import { NgOptimizedImage } from '@angular/common';

@Component({
  selector: 'app-storage',
  imports: [NgOptimizedImage],
  templateUrl: './storage.component.html',
  styleUrl: './storage.component.scss'
})
export class StorageComponent {

  #alertService = inject(AlertService);
  #storageService = inject(StorageService);

  private storageBasePathImages = 'clubs/images/';
  private storageBasePathDocuments = 'clubs/documents/';
  club = input.required<Club>();

  getCDNImage = () => this.#storageService.getFileByPath(this.storageBasePathImages + this.club()?.id.toString()!);
  
  getCDNDocument = () => this.#storageService.getFileByPath(this.storageBasePathDocuments + this.club()?.id.toString()!);

  selectUploadImage(event: any, isDocument = false) {
    this.#alertService.loadingStatus(true);
    const files = event.target.files;
    const file = files[0];

    if (!file) {
      this.#alertService.displayError("No se ha podido subir el archivo");
      return;
    }

    if (file.size > 1024 * 1024 * 10) {
      this.#alertService.displayError("El archivo es demasiado grande");
      return;
    }

    const filePath = isDocument ? this.storageBasePathDocuments : this.storageBasePathImages;
    const message = isDocument ? "Documento cargado correctamente, pendiente de revisión." : "Imagen cargada correctamente.";

    this.addFile(file, this.club()?.id.toString()!, filePath, message);
    event.target.value = '';
  }

  addFile(file: any, fileName: string, basePath: string = this.storageBasePathImages, message: string) {
    this.#storageService.uploadFile(`${basePath}${fileName}`, file)
      // .then((data) => this.add(data.ref.fullPath))
      .then((data) => this.#alertService.displaySuccess(message))
      .catch((error) => {
        this.#alertService.displayError(error.message);
        throw (error.message);
      });
  }

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    target.src = 'logo.png';
  }

}