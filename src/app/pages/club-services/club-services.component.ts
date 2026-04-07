import { Component, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ServiceService } from '../../services/service.service';
import { AlertService } from '../../services/alert.service';
import { ModalComponent } from "../../components/modal/modal.component";
import { ServiceFormComponent } from "./service-form/service-form.component";
import { Service } from '../../interfaces/service';

@Component({
  selector: 'app-club-services',
  imports: [FormsModule, ModalComponent, ServiceFormComponent],
  templateUrl: './club-services.component.html',
  styleUrl: './club-services.component.scss'
})
export default class ClubServicesComponent implements OnInit {

  #route = inject(ActivatedRoute);
  #services = inject(ServiceService);
  #alertService = inject(AlertService);

  protected services = signal<Service[]>([]);
  serviceSelected = signal<Service | undefined>(undefined);
  private clubId = signal<number>(Number(this.#route.snapshot.paramMap.get('clubId')));

  formModal = signal<boolean>(false);
  formModalTemplate = viewChild.required<TemplateRef<any>>('formTemplate');

  ngOnInit(): void {
    this.getServices(this.clubId());
  }

  getServices(clubId: number) {
    this.#alertService.loadingStatus(true);
    this.#services.getAllByClub(clubId).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {
          this.services.set(result);
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }

  openCloseFormModal = () => this.formModal.update(x => !x);

  openUpdateFormModal(service: Service) {
    this.serviceSelected.set(service);
    this.openCloseFormModal();
  }

  closeFormModal = () => {
    this.serviceSelected.set(undefined);
    this.openCloseFormModal();
  };

  submit = (service: Service) => service.id == 0 || !service.id ? this.addService(service) : this.updateService(service);

  addService(service: Service) {
    service.clubId = this.clubId();
    this.#alertService.loadingStatus(true);
    this.#services.add(service).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {
          this.services.update(x => [...x, result]);
          this.closeFormModal();
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }

  updateService(service: Service) {
    this.#alertService.loadingStatus(true);
    this.#services.update(service).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {
          this.services.update(x => x.map(s => s.id == result.id ? result : s));
          this.closeFormModal();
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }
}