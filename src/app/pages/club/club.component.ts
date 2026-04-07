import { Component, inject, OnInit, signal } from '@angular/core';
import { AlertService } from '../../services/alert.service';
import { ClubService } from '../../services/club.service';
import { Club } from '../../interfaces/club';
import { ActivatedRoute, Router } from '@angular/router';
import { MapSimpleComponent } from "../../components/map-simple/map-simple.component";
import { Service } from '../../interfaces/service';
import { EventService } from '../../services/event.service';
import { DatePipe, NgOptimizedImage } from '@angular/common';
import { StorageService } from '../../services/storage.service';

@Component({
  selector: 'app-club',
  standalone: true,
  imports: [MapSimpleComponent, DatePipe, NgOptimizedImage],
  templateUrl: './club.component.html',
  styleUrl: './club.component.scss'
})
export default class ClubComponent implements OnInit {

  #alertService = inject(AlertService);
  #clubService = inject(ClubService);
  #activateRoute = inject(ActivatedRoute);
  #router = inject(Router);
  #eventService = inject(EventService);
  #storageService = inject(StorageService);

  protected club = signal<Club | undefined>(undefined);
  private storageBasePathImages = 'clubs/images/';

  ngOnInit(): void {
    this.getClub(Number(this.#activateRoute.snapshot.params['id']));
  }

  getClub(id: number) {
    this.#alertService.loadingStatus(true);
    this.#clubService.getByIdForClient(id).subscribe({
      next: (data) => {
        let club = this.#alertService.finishRequest(data);
        if (club) {
          this.club.set(club);
          this.getClubEvents(club.id);
        }
      },
      error: (ex) => this.#alertService.displayError(ex.message)
    });
  }

  goToBooking = (service: Service) => this.#router.navigate(['/', 'booking', service.id]);

  getCDNImage = () => this.#storageService.getFileByPath(this.storageBasePathImages + this.club()?.id.toString()!);

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    target.src = 'logo.png';
  }

  getClubEvents(id: number) {
    this.#eventService.getAllByClubIdUpcoming(id).subscribe({
      next: (data) => {
        let events = this.#alertService.finishRequest(data);
        if (events) {
          this.club.update((prev) => {
            if (prev) {
              prev.events = events;
              return prev;
            }
            return prev;
          });
        }
      }
    });
  }

}