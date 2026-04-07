import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Storage, ref, getDownloadURL, uploadBytes, deleteObject } from "@angular/fire/storage";

@Injectable({
  providedIn: 'root'
})
export class StorageService {

  #storage = inject(Storage);

  getFileByPath = (path: string) => `${environment.CDNBasePAth}${path.replaceAll('/', '%2F')}${environment.CDNMediaToken}`;

  uploadFile(urlFile: string, file: any) {
    const storageRef = ref(this.#storage, urlFile);

    const metadata = {
      contentType: file.type,
    };
    
    return uploadBytes(storageRef, file, metadata);
  }

  downloadFile(urlFile: string) {
    const starsRef = ref(this.#storage, urlFile);
    return getDownloadURL(starsRef);
  }

  deleteFile(urlFile: string) {
    const starsRef = ref(this.#storage, urlFile);
    return deleteObject(starsRef);
  }
}