import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-management',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="mgmt-page">
      <h2 class="mgmt-title">{{ isBranchUser ? 'Gestión de Sucursal' : 'Gestión de Negocio' }}</h2>
      <p class="mgmt-subtitle">{{ isBranchUser ? 'Administra el equipo y servicios de tu sucursal' : 'Administra tu equipo, servicios y sucursales' }}</p>

      <div class="mgmt-grid">
        <div class="mgmt-card" (click)="navigate('services')">
          <div class="mgmt-card-icon svc-bg">
            <span class="material-icons">content_cut</span>
          </div>
          <div class="mgmt-card-info">
            <h3>Servicios</h3>
            <p>Precios, duración y disponibilidad</p>
          </div>
          <span class="material-icons mgmt-arrow">arrow_forward_ios</span>
        </div>

        <div class="mgmt-card" (click)="navigate('employees')">
          <div class="mgmt-card-icon emp-bg">
            <span class="material-icons">groups</span>
          </div>
          <div class="mgmt-card-info">
            <h3>Empleados</h3>
            <p>Equipo de trabajo y roles</p>
          </div>
          <span class="material-icons mgmt-arrow">arrow_forward_ios</span>
        </div>

        <!-- Sucursales: solo visible para el dueño -->
        <div *ngIf="!isBranchUser" class="mgmt-card" (click)="navigate('branches')">
          <div class="mgmt-card-icon brn-bg">
            <span class="material-icons">storefront</span>
          </div>
          <div class="mgmt-card-info">
            <h3>Sucursales</h3>
            <p>Ubicaciones y horarios</p>
          </div>
          <span class="material-icons mgmt-arrow">arrow_forward_ios</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .mgmt-page {
      padding: 32px;
      background: #f5f6fa;
      min-height: 100%;
      box-sizing: border-box;
    }
    .mgmt-title {
      font-size: 22px;
      font-weight: 800;
      color: #222;
      margin: 0 0 4px;
    }
    .mgmt-subtitle {
      font-size: 14px;
      color: #888;
      margin: 0 0 28px;
    }
    .mgmt-grid {
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-width: 600px;
    }
    .mgmt-card {
      background: white;
      border-radius: 16px;
      padding: 20px 24px;
      display: flex;
      align-items: center;
      cursor: pointer;
      box-shadow: 0 2px 10px rgba(0,0,0,0.04);
      transition: all 0.2s;
      border: 1px solid #f0f0f0;
    }
    .mgmt-card:hover {
      box-shadow: 0 6px 20px rgba(0,0,0,0.08);
      transform: translateY(-2px);
    }
    .mgmt-card-icon {
      width: 52px; height: 52px;
      border-radius: 14px;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      margin-right: 20px;
    }
    .mgmt-card-icon .material-icons { font-size: 26px; color: white; }
    .svc-bg { background: linear-gradient(135deg, #1976D2, #42a5f5); }
    .emp-bg { background: linear-gradient(135deg, #2e7d32, #66bb6a); }
    .brn-bg { background: linear-gradient(135deg, #e65100, #ff9800); }
    .mgmt-card-info { flex: 1; }
    .mgmt-card-info h3 { margin: 0 0 3px; font-size: 16px; font-weight: 700; color: #222; }
    .mgmt-card-info p { margin: 0; font-size: 13px; color: #888; }
    .mgmt-arrow { color: #ccc; font-size: 16px; }
  `]
})
export class ManagementComponent implements OnInit {
  isBranchUser = false;

  constructor(
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: object
  ) { }

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.isBranchUser = localStorage.getItem('userRole') === 'sucursal';
    }
  }

  navigate(path: string) {
    this.router.navigate(['/main/management', path]);
  }
}
