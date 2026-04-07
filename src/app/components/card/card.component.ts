import { Component, EventEmitter, inject, input, output, signal, TemplateRef, viewChild } from '@angular/core';
import { Club } from '../../interfaces/club';
import { ClubService } from '../../services/club.service';
import { RouterLink } from '@angular/router';
import { ModalComponent } from "../modal/modal.component";
import { MapSimpleComponent } from "../map-simple/map-simple.component";
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { StorageService } from '../../services/storage.service';
import { CategoryPipe } from '../../common/category.pipe';

@Component({
  selector: 'app-card',
  standalone: true,
  imports: [RouterLink, ModalComponent, MapSimpleComponent, NgOptimizedImage, CategoryPipe, CommonModule],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent {
  isFavorite: boolean = false;
  favoriteToggled = new EventEmitter<boolean>();

  #clubService = inject(ClubService);
  #storageService = inject(StorageService);
  club = input.required<Club>();
  admin = input<boolean>(false);
  buttonAction = output<number>();
  storageOutput = output();

  mapModal = signal<boolean>(false);
  formMapTemplate = viewChild.required<TemplateRef<any>>('mapTemplate');

  private storageBasePathImages = 'clubs/images/';

  toggleFavorite(event: Event): void {
    event.stopPropagation(); 
    this.isFavorite = !this.isFavorite;
    this.favoriteToggled.emit(this.isFavorite);
  }
  protected buttons = signal(
    [
      {
        id: 2,
        name: 'Reservas',
        routerLink: '/club-bookings/'
      },
      {
        id: 3,
        name: 'Servicios',
        routerLink: '/club-services/'
      },
      {
        id: 4,
        name: 'Eventos',
        routerLink: '/club-events/'
      }
    ]
  )

  getClubScore = (score: number) => this.#clubService.getClubScore(score);

  actionClick = () => this.buttonAction.emit(this.club().id);

  openStorageModal = () => this.storageOutput.emit();

  openCloseMapModal = () => this.mapModal.update(x => !x);

  getCDNImage = () => this.#storageService.getFileByPath(this.storageBasePathImages + this.club()?.id.toString()!);

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    target.src = 'logo.png';
  }

  getClubImageUrl() {
    const clubValue = this.club();
    return clubValue?.image || this.#storageService.getFileByPath(this.storageBasePathImages + clubValue.id.toString());
  }
  
  

}