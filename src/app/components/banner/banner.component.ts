import { Component, AfterViewInit, inject, OnInit } from '@angular/core';
import Swiper from 'swiper';
import { Autoplay } from 'swiper/modules';
import { CommonModule } from '@angular/common';
import { EventService } from '../../services/event.service';
import { Event } from '../../interfaces/event';

Swiper.use([Autoplay]);

@Component({
  selector: 'app-banner',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './banner.component.html',
  styleUrl: './banner.component.scss'
})
export class BannerComponent implements OnInit, AfterViewInit {
  #eventService = inject(EventService);
  events: Event[] = [];


  swiperInitialized = false;

  ngOnInit(): void {
    this.#eventService.getAllByClubIdUpcoming(10).subscribe({
      next: (res) => {
        this.events = res.value || [];
        console.log('Eventos obtenidos:', this.events );
       
        setTimeout(() => {
          if (!this.swiperInitialized) {
            new Swiper('.mySwiper', {
              loop: true,
              autoplay: {
                delay: 4000,
                disableOnInteraction: false,
              },
              speed: 600,
            });
            this.swiperInitialized = true;
          }
        }, 0);
      },
      error: (err) => console.error('Error al cargar eventos', err)
    });
  }


  ngAfterViewInit(): void {
    setTimeout(() => {
      new Swiper('.mySwiper', {
        loop: true,
        autoplay: {
          delay: 4000,
          disableOnInteraction: false,
        },
        speed: 600,
      });
    }, 0);
  }
}
