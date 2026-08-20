import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { MovieAdmissionConsumeResponse } from '../../../core/admin-api/admin-movie.models';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { extractTokenFromRaw } from '../../../core/admin-api/admin-qr.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { resolveMovieScannerAccess } from '../../../core/admin-api/movie-business-context.util';

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

@Component({
  selector: 'app-movie-qr-scanner',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './movie-qr-scanner.component.html',
  styleUrl: './movie-qr-scanner.component.scss',
})
export class MovieQrScannerComponent implements OnInit, OnDestroy {
  #api = inject(AdminMovieService);
  #errors = inject(ApiErrorService);
  #session = inject(AdminSessionService);

  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;

  consuming = signal(false);
  error = signal('');
  notice = signal('');
  forbidden = signal(false);
  cameraActive = signal(false);
  cameraError = signal('');
  result = signal<MovieAdmissionConsumeResponse | null>(null);
  token = '';

  readonly canUseCamera =
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof window !== 'undefined' &&
    !!window.BarcodeDetector;

  #stream: MediaStream | null = null;
  #detector: BarcodeDetectorLike | null = null;
  #scanTimer = 0;
  #lastDetected = '';

  ngOnInit(): void {
    const access = resolveMovieScannerAccess(this.#session);
    this.forbidden.set(access.forbidden);
    this.notice.set(access.message);
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  async startCamera(): Promise<void> {
    this.cameraError.set('');
    this.error.set('');
    if (!this.canUseCamera || !window.BarcodeDetector) {
      this.cameraError.set('Este navegador no soporta lector QR nativo. Usa entrada manual.');
      return;
    }
    try {
      this.#detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      this.#stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      const video = this.video?.nativeElement;
      if (!video) return;
      video.srcObject = this.#stream;
      await video.play();
      this.cameraActive.set(true);
      this.scanFrame();
    } catch (error) {
      this.cameraError.set(error instanceof Error ? error.message : 'No se pudo abrir la cámara.');
      this.stopCamera();
    }
  }

  stopCamera(): void {
    if (this.#scanTimer) cancelAnimationFrame(this.#scanTimer);
    this.#scanTimer = 0;
    this.#stream?.getTracks().forEach(track => track.stop());
    this.#stream = null;
    this.cameraActive.set(false);
  }

  consume(): void {
    const token = this.token.trim();
    this.result.set(null);
    this.error.set('');
    if (token.length < 20) {
      this.token = '';
      return this.error.set('El token es requerido y debe tener al menos 20 caracteres.');
    }
    if (!window.confirm('¿Consumir esta admisión? La operación no se puede deshacer.')) {
      this.token = '';
      return;
    }
    this.consuming.set(true);
    this.#api
      .consumeAdmission(token)
      .pipe(
        finalize(() => {
          this.token = '';
          this.consuming.set(false);
        })
      )
      .subscribe({
        next: response => {
          if (isApiFailure(response)) {
            return this.error.set(response.msg ?? response.message ?? 'No se pudo consumir la admisión.');
          }
          const value = response.value ?? response.data;
          if (!value) return this.error.set('El servidor no devolvió el resultado del consumo.');
          this.result.set({
            qrId: value.qrId,
            reservationId: value.reservationId,
            consumedAt: value.consumedAt,
          });
        },
        error: error => this.error.set(this.#errors.getErrorMessage(error)),
      });
  }

  private scanFrame = async (): Promise<void> => {
    if (!this.cameraActive() || !this.#detector) return;
    const video = this.video?.nativeElement;
    if (video && video.readyState >= 2) {
      try {
        const codes = await this.#detector.detect(video);
        const raw = codes[0]?.rawValue?.trim() ?? '';
        if (raw && raw !== this.#lastDetected) {
          this.#lastDetected = raw;
          const token = extractTokenFromRaw(raw) || raw;
          this.token = token;
          this.stopCamera();
          this.consume();
          return;
        }
      } catch {
        // keep scanning
      }
    }
    this.#scanTimer = requestAnimationFrame(this.scanFrame);
  };
}
