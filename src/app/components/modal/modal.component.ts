import { NgTemplateOutlet } from '@angular/common';
import { Component, input, output, signal, TemplateRef } from '@angular/core';
import { openClose, openCloseTimingInt } from '../../common/animations';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.scss',
  animations: [openClose]
})
export class ModalComponent {

  modalTitle = input<string>();
  closeModalAction = output<boolean>();
  data = input.required<TemplateRef<any> | null>();
  isOpen = signal(false);

  ngOnInit() {
    setTimeout(() => this.changeOpenValue(), openCloseTimingInt);
  }

  closeModal = () => {
    this.changeOpenValue();
    setTimeout(() => this.closeModalAction.emit(false), openCloseTimingInt);
  }

  changeOpenValue = () => this.isOpen.update(x => !x);

}