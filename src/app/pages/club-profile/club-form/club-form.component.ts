import { Component, inject, input, output } from '@angular/core';
import { Club } from '../../../interfaces/club';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BusinessCategoryService } from '../../../services/business-category.service';
import { LocationCatalogService } from '../../../shared/locations/location-catalog.service';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';

@Component({
  selector: 'app-club-form',
  imports: [ReactiveFormsModule, LocationSelectorComponent],
  templateUrl: './club-form.component.html',
  styleUrl: './club-form.component.scss'
})
export class ClubFormComponent {

  club = input<Club>();
  emitClub = output<Club>();
  private readonly businessCategoryService = inject(BusinessCategoryService);
  private readonly locationCatalog = inject(LocationCatalogService);

  protected categories = this.businessCategoryService.categories;
  location: LocationFields = this.locationCatalog.emptyLocation();

  clubForm: FormGroup = inject(FormBuilder).group({
    id: [0],
    name: ['', Validators.required],
    description: ['', Validators.required],
    identityDocument: ['', Validators.required],
    phone: ['', Validators.required],
    whatsapp: [''],
    schedule: [''],
    category: [null],
    address: ['', Validators.required],
    latitude: [0, Validators.required],
    longitude: [0, Validators.required],
    city: ['', Validators.required],
    state: ['', Validators.required],
    country: ['', Validators.required],
  });

  ngOnInit(): void {
    this.businessCategoryService.load().subscribe();
    if (this.club() !== undefined)
      this.initForm(this.club()!);
  }

  initForm(club: Club) {
    this.location = this.locationCatalog.fromApiRecord(club);
    const apiLocation = this.locationCatalog.toBusinessApi(this.location);
    this.clubForm.controls['id'].setValue(club.id);
    this.clubForm.controls['name'].setValue(club.name);
    this.clubForm.controls['description'].setValue(club.description);
    this.clubForm.controls['identityDocument'].setValue(club.identityDocument);
    this.clubForm.controls['phone'].setValue(club.phone);
    this.clubForm.controls['whatsapp'].setValue(club.whatsapp);
    this.clubForm.controls['schedule'].setValue(club.schedule);
    this.clubForm.controls['category'].setValue(club.category);
    this.clubForm.controls['address'].setValue(club.address);
    this.clubForm.controls['latitude'].setValue(club.latitude);
    this.clubForm.controls['longitude'].setValue(club.longitude);
    this.clubForm.controls['city'].setValue(apiLocation.city);
    this.clubForm.controls['state'].setValue(apiLocation.state);
    this.clubForm.controls['country'].setValue(apiLocation.country);
  }

  onLocationChange(next: LocationFields): void {
    this.location = next;
    const apiLocation = this.locationCatalog.toBusinessApi(next);
    this.clubForm.patchValue({
      country: apiLocation.country,
      state: apiLocation.state,
      city: apiLocation.city,
    });
  }

  submit = () => this.club() !== undefined ? this.updateClub() : this.newClub();

  updateClub = () => this.emitClub.emit({ ...this.club()!, ...this.clubForm.value });

  newClub = () => this.emitClub.emit({ ...this.clubForm.value });

}
