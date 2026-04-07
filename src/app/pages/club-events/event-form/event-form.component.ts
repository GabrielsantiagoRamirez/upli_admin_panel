import { Component, inject, input, output } from '@angular/core';
import { Event } from '../../../interfaces/event';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-event-form',
  imports: [ReactiveFormsModule],
  templateUrl: './event-form.component.html',
  styleUrl: './event-form.component.scss'
})
export class EventFormComponent {

  event = input<Event>();

  emitEvent = output<Event>();

  eventForm: FormGroup = inject(FormBuilder).group({
    id: [0],
    title: [''],
    description: [''],
    startDate: [''],
    statusId: [0]
  });

  ngOnInit(): void {
    if (this.event() !== undefined)
      this.initForm(this.event()!);
  }

  initForm(event: Event) {
    this.eventForm.controls['id'].setValue(event.id);
    this.eventForm.controls['title'].setValue(event.title);
    this.eventForm.controls['description'].setValue(event.description);
    this.eventForm.controls['startDate'].setValue(event.startDate);
    this.eventForm.controls['statusId'].setValue(event.statusId);
  }

  submit = () => this.event() !== undefined ? this.updateEvent() : this.newEvent();

  updateEvent = () => this.emitEvent.emit({ ...this.event()!, ...this.eventForm.value });

  newEvent = () => this.emitEvent.emit({ ...this.eventForm.value });

}