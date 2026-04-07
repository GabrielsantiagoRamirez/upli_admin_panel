import { Component, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { AlertService } from '../../services/alert.service';
import { EventService } from '../../services/event.service';
import { ActivatedRoute } from '@angular/router';
import { Event } from '../../interfaces/event';
import { ModalComponent } from "../../components/modal/modal.component";
import { EventFormComponent } from "./event-form/event-form.component";
import { CommonModule, DatePipe } from '@angular/common';
import { StatusPipe } from '../../common/status.pipe';
import { FormsModule } from '@angular/forms';
import { Club } from '../../interfaces/club';
import { ClubService } from '../../services/club.service';
import { UserService } from '../../services/user.service';

@Component({
  selector: 'app-club-events',
  imports: [ModalComponent, EventFormComponent, DatePipe, StatusPipe, CommonModule, FormsModule],
  templateUrl: './club-events.component.html',
  styleUrl: './club-events.component.scss'
})
export default class ClubEventsComponent implements OnInit {
  #clubService = inject(ClubService);
  #userService = inject(UserService);
  #alertService = inject(AlertService);
  #eventService = inject(EventService);
  #activatedRoute = inject(ActivatedRoute);
  eventList = signal<Event[]>([]);
  eventSelected = signal<Event | undefined>(undefined);
  fileInput = viewChild.required<HTMLInputElement>('fileInput');
  formModal = signal<boolean>(false);
  formModalTemplate = viewChild.required<TemplateRef<any>>('formTemplate');
  uploadedImage: File | null = null;
  imagePreviewUrl: string | ArrayBuffer | null = null;
  fileName = '';

  clubs: Club[] = [];
  selectedClubId: number | null = null;


  createEmptyEvent(): Event {
    return {
      id: 0,
      title: '',
      description: '',
      startDate: null,
      endDate: null,
      statusId: 0,
      clubId: 0,
      imageBase64: '',
      image: '',
      action: '',

    };
  }

  formEvent = this.createEmptyEvent();


  ngOnInit(): void {

    const currentUser = this.#userService.clubUser();
    console.log('Usuario logueado:', currentUser);
    if (currentUser && currentUser.id) {
      this.#clubService.getAllByUser(currentUser.id).subscribe({
        next: (res) => {
          console.log('Clubes obtenidos:', res.value);
          if (res.status) {
            this.clubs = res.value;
          } else {
            console.warn('Sin clubes disponibles');
          }
        },
        error: (err) => {
          console.error('Error al obtener clubes:', err);
        }

      });

    }
  }




  openCloseFormModal = () => this.formModal.update(x => !x);

  openUpdateFormModal(event: Event) {
    this.eventSelected.set(event);
    this.openCloseFormModal();
  }

  closeFormModal = () => {
    this.eventSelected.set(undefined);
    this.openCloseFormModal();
  };

  onload = (e: ProgressEvent<FileReader>) => {
    const img = new Image();
    img.onload = () => {
      if (img.width !== 402 || img.height !== 125) {
        this.#alertService.displayError('La imagen debe ser exactamente de 402x125 píxeles.');
        this.uploadedImage = null;
        this.imagePreviewUrl = null;
        return;
      }
      this.imagePreviewUrl = img.src;
    };
    img.src = e.target?.result as string;
  };



  submit = (event: Event) => {
    if (!this.selectedClubId) {
      this.#alertService.displayError('Debes seleccionar un club.');
      return;
    }

    const evt = event ?? this.createEmptyEvent();

    evt.clubId = this.selectedClubId;
    evt.statusId = 1;
    evt.startDate = evt.startDate?.trim() || null;
    evt.endDate = evt.endDate?.trim() || null;

    
    const camposRequeridos: { campo: string; valor: any }[] = [
      { campo: 'Título', valor: evt.title },
      { campo: 'Descripción', valor: evt.description },
      { campo: 'Fecha de inicio', valor: evt.startDate },
      { campo: 'Fecha de fin', valor: evt.endDate },
    ];

    const campoFaltante = camposRequeridos.find(c => !c.valor || c.valor.toString().trim() === '');
    if (campoFaltante) {
      this.#alertService.displayError(`El campo "${campoFaltante.campo}" es obligatorio.`);
      return;
    }

   
    if (this.uploadedImage) {
      const reader = new FileReader();
      reader.onload = () => {
        evt.imageBase64 = reader.result as string;

        if (!evt.id || evt.id === 0) {
          this.addEvent(evt);
        } else {
          this.updateEvent(evt);
        }
      };

      reader.readAsDataURL(this.uploadedImage);
    } else {
      if (!evt.id || evt.id === 0) {
        this.#alertService.displayError('Debes subir una imagen.');
        return;
      } else {
        this.updateEvent(evt);
      }
    }
  };




  addEvent(event: Event) {
   
    this.#alertService.loadingStatus(true);

    this.#eventService.add(event).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {

          this.eventList.update(x => [...x, result]);


          this.#alertService.displaySuccess('Evento registrado correctamente');


          this.resetForm();


        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }


  updateEvent(event: Event) {
    this.#alertService.loadingStatus(true);
    this.#eventService.update(event).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {
          this.eventList.update(x => x.map(s => s.id == result.id ? result : s));
          this.closeFormModal();
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }

  truncateText(text: string, maxLength: number): string {
    return text.length > maxLength ? text.slice(0, maxLength) + '...' : text;
  }
  onFileSelected(event: any): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      // Validar tamaño (2 MB)
      const maxSizeInBytes = 2 * 1024 * 1024;
      if (file.size > maxSizeInBytes) {
        this.#alertService.displayError('La imagen no debe superar los 2 MB.');
        return;
      }

      this.uploadedImage = file;
      this.fileName = file.name;

      const reader = new FileReader();
      reader.onload = this.onload;

      reader.readAsDataURL(file);
    }
  }

  resetForm(): void {
    this.formEvent = this.createEmptyEvent();
    this.uploadedImage = null;
    this.imagePreviewUrl = null;
    this.fileName = '';
    this.selectedClubId = null;
  }

}