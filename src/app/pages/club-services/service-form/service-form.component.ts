import { Component, inject, input, OnInit, output } from '@angular/core';
import { Service } from '../../../interfaces/service';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-service-form',
  imports: [ReactiveFormsModule],
  templateUrl: './service-form.component.html',
  styleUrl: './service-form.component.scss'
})
export class ServiceFormComponent implements OnInit {

  service = input<Service>();

  emitService = output<Service>();

  serviceForm: FormGroup = inject(FormBuilder).group({
    id: [0],
    code: [''],
    title: [''],
    description: [''],
    capacity: [0],
    duration: [0],
    price: [0],
    statusId: [0]
  });

  ngOnInit(): void {
    if (this.service() !== undefined)
      this.initForm(this.service()!);
  }

  initForm(service: Service) {
    this.serviceForm.controls['id'].setValue(service.id);
    this.serviceForm.controls['code'].setValue(service.code);
    this.serviceForm.controls['title'].setValue(service.title);
    this.serviceForm.controls['description'].setValue(service.description);
    this.serviceForm.controls['capacity'].setValue(service.capacity);
    this.serviceForm.controls['duration'].setValue(service.duration);
    this.serviceForm.controls['price'].setValue(service.price);
    this.serviceForm.controls['statusId'].setValue(service.statusId);
  }

  submit = () => this.service() !== undefined ? this.updateService() : this.newService();

  updateService = () => this.emitService.emit({ ...this.service()!, ...this.serviceForm.value });

  newService = () => this.emitService.emit({ ...this.serviceForm.value });
}