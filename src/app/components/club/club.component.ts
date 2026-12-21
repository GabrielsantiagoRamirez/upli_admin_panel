import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClubService } from '../../services/club.service';
import { Club, ClubCreateDTO } from '../../interfaces/club';
import { Response } from '../../interfaces/response';
import { RouterModule } from '@angular/router'; 
import { BusinessCategoryService } from '../../services/business-category.service';

@Component({
  selector: 'app-club',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './club.component.html',
  styleUrl: './club.component.scss',
})
export class ClubComponent implements OnInit {
  clubs: Club[] = [];
  currentStep = 1;
  formOpen = false;
  categories = this.businessCategoryService.categories;

  newClub: ClubCreateDTO = {
    name: '',
    description: '',
  };

  constructor(private clubService: ClubService, private businessCategoryService: BusinessCategoryService) {}

  ngOnInit(): void {
    this.businessCategoryService.load().subscribe();
    this.getClubs();
    
  }

 

  
  

  getClubs() {
    this.clubService.getAll().subscribe({
      next: (res) => {
        if (res.status) {
          this.clubs = res.value || [];
        }
      },
      error: (err) => console.error('Error cargando clubes:', err),
    });
  }

  addClub() {
    this.clubService.add(this.newClub).subscribe({
      next: (res) => {
        if (res.status && res.value) {
          this.clubs.unshift(res.value);
          this.newClub = {
            name: '',
            description: '',
          };
        }
      },
      error: (err) => console.error('Error al agregar club:', err),
    });
  }
}
