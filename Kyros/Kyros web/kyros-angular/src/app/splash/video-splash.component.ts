import { Component, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
    selector: 'app-video-splash',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="splash-container">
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

    constructor(private router: Router) { }

    ngAfterViewInit() {
        if (this.videoPlayer) {
            const video = this.videoPlayer.nativeElement;
            video.muted = true; // Asegurar muted

            video.play().catch(err => {
                console.error("Autoplay falló (política de navegador):", err);
                // Fallback: Si no reproduce, esperar 2s y redirigir
                setTimeout(() => this.onVideoEnded(), 2000);
            });
        }
    }

    onVideoEnded() {
        // Navegar al layout principal
        this.router.navigate(['/main']);
    }
}
