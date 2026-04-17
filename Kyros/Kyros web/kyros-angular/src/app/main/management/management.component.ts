import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-management',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="management-container">
      <div class="option-card" (click)="navigate('services')">
        <div class="icon-circle">
          <span class="material-icons">content_cut</span>
        </div>
        <div class="text-info">
          <h3 class="title">Servicios</h3>
          <p class="subtitle">Precios y duración</p>
        </div>
        <span class="material-icons arrow">chevron_right</span>
      </div>

      <div class="option-card" (click)="navigate('employees')">
        <div class="icon-circle">
          <span class="material-icons">people</span>
        </div>
        <div class="text-info">
          <h3 class="title">Empleados</h3>
          <p class="subtitle">Equipo de trabajo</p>
        </div>
        <span class="material-icons arrow">chevron_right</span>
      </div>

      <div class="option-card" (click)="navigate('branches')">
        <div class="icon-circle">
          <span class="material-icons">store</span>
        </div>
        <div class="text-info">
          <h3 class="title">Sucursales</h3>
          <p class="subtitle">Locales y horarios</p>
        </div>
        <span class="material-icons arrow">chevron_right</span>
      </div>
    </div>
  `,
  styles: [`
    .management-container {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .option-card {
      background: white;
      border-radius: 16px;
      padding: 20px;
      display: flex;
      align-items: center;
      cursor: pointer;
      box-shadow: 0 4px 10px rgba(0,0,0,0.02);
      transition: transform 0.2s;
    }
    .option-card:active {
      transform: scale(0.98);
    }
    .icon-circle {
      width: 50px;
      height: 50px;
      border-radius: 50%;
      background: rgba(103, 58, 183, 0.1);
      color: #673AB7;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .icon-circle .material-icons {
      font-size: 28px;
    }
    .text-info {
      flex: 1;
      margin-left: 20px;
    }
    .title {
      margin: 0;
      font-size: 18px;
      font-weight: bold;
    }
    .subtitle {
      margin: 4px 0 0 0;
      font-size: 14px;
      color: #757575;
    }
    .arrow {
      color: #e0e0e0;
    }
  `]
})
export class ManagementComponent {
  constructor(private router: Router) { }

  navigate(path: string) {
    this.router.navigate(['/main/management', path]);
  }
}
