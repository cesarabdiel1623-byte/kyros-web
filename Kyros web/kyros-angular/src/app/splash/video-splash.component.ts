import { Component, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-video-splash',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="splash-container" *ngIf="!isSkipping">
      <!-- muted requerido para autoplay en la mayoría de navegadores modernos -->
      <video #videoPlayer muted playsinline (ended)="onVideoEnded()">
        <source src="assets/videos/intro.mp4" type="video/mp4">
        Tu navegador no soporta el tag de video.
      </video>
    </div>
  `,
  styles: [`
    .splash-container {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      background-color: white;
      margin: 0;
      padding: 0;
    }
    video {
      /* Ajustar tamaño similar al móvil o responsive */
      max-width: 100%;
      max-height: 100%;
      width: 300px; /* Tamaño base móvil */
      height: auto;
    }
    @media (min-width: 768px) {
      video {
        width: 400px; /* Un poco más grande en desktop */
      }
    }
  `]
})
export class VideoSplashComponent implements AfterViewInit {
  @ViewChild('videoPlayer') videoPlayer!: ElementRef<HTMLVideoElement>;
  isSkipping = false;

  constructor(private router: Router, private auth: AuthService) {
    if (sessionStorage.getItem('splash_shown') === 'true') {
      this.isSkipping = true;
    }
  }

  ngAfterViewInit() {
    if (this.isSkipping) {
      this.onVideoEnded();
      return;
    }

    if (this.videoPlayer) {
      const video = this.videoPlayer.nativeElement;
      video.muted = true;

      video.play().catch(err => {
        console.error("Autoplay falló (política de navegador):", err);
        setTimeout(() => this.onVideoEnded(), 2000);
      });
    }
  }

  async onVideoEnded() {
    sessionStorage.setItem('splash_shown', 'true');
    // Usar replaceUrl para que /splash no se quede en el historial
    await this.auth.redirectUserBySubscription(true);
  }
}
