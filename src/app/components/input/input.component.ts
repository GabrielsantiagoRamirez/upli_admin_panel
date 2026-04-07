import { Component, forwardRef, input, model } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-input',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => InputComponent),
    multi: true,
  }],
  template: `
  <div class="inputBox">
    <input [type]="type()" [(ngModel)]='inputModel' (ngModelChange)="onInputChange($event)" >
    <span class="inputPlaceholder">{{placeHolder()}}</span>
  </div>`
})
export class InputComponent implements ControlValueAccessor {
  placeHolder = input.required();
  inputModel = model('');
  type = input('text');
  private onChange: any = () => { };
  private onTouched: any = () => { };

  writeValue = (obj: any): void => this.inputModel = obj;
  registerOnChange = (fn: any): void => this.onChange = fn;
  registerOnTouched = (fn: any): void => this.onTouched = fn;
  setDisabledState? = (isDisabled: boolean): void => { };
  onInputChange = (value: number) => this.onChange(value);
}