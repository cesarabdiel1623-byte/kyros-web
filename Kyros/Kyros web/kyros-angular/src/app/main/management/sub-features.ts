import { Component, OnInit, OnDestroy, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { AuthService } from '../../auth.service';
import { Subscription } from 'rxjs';
import { Router } from '@angular/router';

// --- Shared Styles for Lists ---
const listStyles = `
  .page-container { padding: 20px; background: #fff; height: 100vh; overflow-y: auto; position: relative; box-sizing: border-box; display: flex; flex-direction: column; }
  .page-header { margin-bottom: 24px; display: flex; align-items: center; flex-shrink: 0; }
  .back-btn { background: none; border: none; cursor: pointer; margin-right: 16px; color: #333; padding: 0; display: flex; align-items: center; } 
  .page-title { font-size: 22px; font-weight: bold; color: #333; margin: 0; }
  
  .list { display: flex; flex-direction: column; gap: 12px; padding-bottom: 80px; }

  .card { 
      background: #fdfafc; /* Light purple tint bg matches mobile */
      padding: 16px; 
      border-radius: 16px; 
      display: flex; 
      align-items: center; 
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      border: 1px solid #f3e5f5;
  }
  .icon-circle { 
      width: 48px; height: 48px; 
      background: #ebdcf9; /* Lighter purple circle */
      border-radius: 50%; 
      display: flex; align-items: center; justify-content: center; 
      color: #7e57c2; /* Deep purple icon */
      margin-right: 16px;
      flex-shrink: 0;
  }
  .card-content { flex: 1; }
  .name { margin: 0 0 4px 0; font-size: 16px; font-weight: bold; color: #222; }
  .details { margin: 0; color: #666; font-size: 14px; font-weight: 500; }
  
  .details-price {
      color: #673AB7; font-weight: bold; margin-left: 8px;
  }
  
  .delete-btn { background: none; border: none; color: #e53935; cursor: pointer; padding: 8px; margin-left: 8px;}
  
  /* FAB positioned fixed relative to viewport */
  .fab {
      position: fixed; bottom: 32px; right: 32px;
      width: 64px; height: 64px;
      background: #efe7f6; /* Light purple from screenshot */
      color: #000;
      border-radius: 20px; /* Squircle */
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      border: none; cursor: pointer;
      z-index: 9999;
      font-size: 24px;
      transition: transform 0.2s;
  }
  .fab:active { transform: scale(0.95); }
  
  .loading { text-align: center; padding: 100px 0; color: #999; width: 100%; display: flex; justify-content: center; align-items: center; }
  .error { padding: 16px; background: #ffebee; color: #c62828; border-radius: 8px; margin-bottom: 20px; }
  .empty-state { text-align: center; padding: 60px; color: #757575; font-size: 16px; }
`;

// --- Services Component ---
@Component({
  selector: 'app-services',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <header class="page-header">
        <button class="back-btn" (click)="goBack()">
            <span class="material-icons" style="font-size: 28px;">arrow_back</span>
        </button>
        <h2 class="page-title">Servicios</h2>
      </header>
      
      <div *ngIf="isLoading" class="loading">Cargando...</div>
      <div *ngIf="error" class="error">{{error}}</div>
      
      <div *ngIf="!isLoading && !error" class="list">
        <div *ngIf="services.length === 0" class="empty-state">
            No hay servicios registrados.
        </div>
        <!-- Added (click) to card for edit -->
        <div *ngFor="let s of services" class="card" (click)="onEdit(s)" style="cursor: pointer;">
          <div class="icon-circle">
            <span class="material-icons">content_cut</span>
          </div>
          <div class="card-content">
             <h3 class="name">{{s.name}}</h3>
             <p class="details">
                {{s.duration}} min
                <span class="details-price">\${{s.price}}</span>
             </p>
          </div>
          <!-- Stop propagation so delete doesn't trigger edit -->
          <button class="delete-btn" (click)="$event.stopPropagation(); onDelete(s)">
            <span class="material-icons">delete</span>
          </button>
        </div>
      </div>
      
      <button class="fab" (click)="onAdd()">
        <span class="material-icons">add</span>
      </button>
    </div>
  `,
  styles: [listStyles]
})
export class ServicesComponent implements OnInit, OnDestroy {
  services: any[] = [];
  isLoading = true;
  error: string | null = null;
  private authSub: Subscription | undefined;

  constructor(
    private auth: AuthService,
    private router: Router,
    private location: Location,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    this.authSub = this.auth.currentUser$.subscribe((user: any) => {
      if (user) {
        this.loadServices();
      }
    });
  }

  ngOnDestroy() {
    if (this.authSub) this.authSub.unsubscribe();
  }

  goBack() {
    this.location.back();
  }

  async loadServices() {
    try {
      this.ngZone.run(() => { this.isLoading = true; });

      const { data, error } = await this.auth.client.from('services').select('*').order('name');

      this.ngZone.run(() => {
        if (error) throw error;
        this.services = data || [];
        this.isLoading = false;
        this.error = null;
        this.cdr.detectChanges(); // Explicit check
      });

    } catch (e: any) {
      this.ngZone.run(() => {
        console.error('Error loading services:', e);
        this.error = 'Error cargando servicios';
        this.isLoading = false;
      });
    }
  }

  onAdd() {
    this.router.navigate(['/main/management/services/new']);
  }

  onEdit(service: any) {
    // Navigate to validation/edit/:id
    this.router.navigate(['/main/management/services', service.id]);
  }

  async onDelete(service: any) {
    if (!confirm('¿Eliminar servicio?')) return;
    try {
      const { error } = await this.auth.client.from('services').delete().eq('id', service.id);
      if (error) throw error;
      this.loadServices();
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }
}

// --- Employees Component ---
@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <header class="page-header">
        <button class="back-btn" (click)="goBack()">
            <span class="material-icons" style="font-size: 28px;">arrow_back</span>
        </button>
        <h2 class="page-title">Empleados</h2>
      </header>
      
      <div *ngIf="isLoading" class="loading">Cargando...</div>
      <div *ngIf="error" class="error">{{error}}</div>
      
      <div *ngIf="!isLoading && !error" class="list">
         <div *ngIf="employees.length === 0" class="empty-state">
            No hay empleados registrados.
        </div>
        <!-- Added (click) to card for edit -->
        <div *ngFor="let e of employees; let i = index" class="card" (click)="onEdit(e)" style="cursor: pointer;">
          <div class="avatar-circle" [ngClass]="getAvatarColor(i)">
             {{getInitials(e.first_name, e.last_name)}}
          </div>
          <div class="card-content">
             <h3 class="name">{{e.first_name}} {{e.last_name}}</h3>
             <p class="role">{{e.role || 'Estilista'}}</p>
             <p class="phone" *ngIf="e.phone">
                <span class="material-icons phone-icon">call</span>
                {{e.phone}}
             </p>
          </div>
          <button class="delete-btn" (click)="$event.stopPropagation(); onDelete(e)">
            <span class="material-icons">delete</span>
          </button>
        </div>
      </div>

      <button class="fab" (click)="onAdd()">
        <span class="material-icons">add</span>
      </button>
    </div>
  `,
  styles: [listStyles + `
    .avatar-circle { 
        width: 48px; height: 48px; border-radius: 50%; 
        display: flex; align-items: center; justify-content: center; 
        color: white; font-weight: bold; font-size: 18px;
        margin-right: 16px; flex-shrink: 0;
    }
    .color-1 { background-color: #9c27b0; } 
    .color-2 { background-color: #f44336; } 
    .color-3 { background-color: #ff9800; } 
    .color-4 { background-color: #4caf50; } 
    .color-0 { background-color: #2196f3; } 
    
    .role { margin: 0; font-size: 14px; color: #666; }
    .phone { margin: 4px 0 0 0; font-size: 14px; color: #666; display: flex; align-items: center; gap: 4px; }
    .phone-icon { font-size: 16px; color: #999; }
  `]
})
export class EmployeesComponent implements OnInit, OnDestroy {
  employees: any[] = [];
  isLoading = true;
  error: string | null = null;
  private authSub: Subscription | undefined;

  constructor(
    private auth: AuthService,
    private router: Router,
    private location: Location,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    this.authSub = this.auth.currentUser$.subscribe((user: any) => {
      if (user) {
        this.loadEmployees();
      }
    });
  }

  ngOnDestroy() {
    if (this.authSub) this.authSub.unsubscribe();
  }

  async loadEmployees() {
    try {
      this.ngZone.run(() => { this.isLoading = true; });

      const { data, error } = await this.auth.client.from('employees').select('*').order('first_name');

      this.ngZone.run(() => {
        if (error) throw error;
        this.employees = data || [];
        this.isLoading = false;
        this.error = null;
        this.cdr.detectChanges();
      });

    } catch (e: any) {
      this.ngZone.run(() => {
        console.error(e);
        this.error = 'Error cargando empleados';
        this.isLoading = false;
      });
    }
  }

  getInitials(first: string, last: string): string {
    return (first?.charAt(0) || '') + (last?.charAt(0) || '');
  }

  getAvatarColor(index: number): string {
    return `color-${index % 5}`;
  }

  goBack() {
    this.location.back();
  }

  onAdd() {
    this.router.navigate(['/main/management/employees/new']);
  }

  onEdit(e: any) {
    this.router.navigate(['/main/management/employees', e.id]);
  }

  async onDelete(emp: any) {
    if (!confirm('¿Eliminar empleado?')) return;
    try {
      const { error } = await this.auth.client.from('employees').delete().eq('id', emp.id);
      if (error) throw error;
      this.loadEmployees();
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }
}

// --- Branches Component ---
@Component({
  selector: 'app-branches',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <header class="page-header">
        <button class="back-btn" (click)="goBack()">
            <span class="material-icons" style="font-size: 28px;">arrow_back</span>
        </button>
        <h2 class="page-title">Sucursales</h2>
      </header>
      
      <div *ngIf="isLoading" class="loading">Cargando...</div>
      <div *ngIf="error" class="error">{{error}}</div>
      
      <div *ngIf="!isLoading && !error" class="list">
         <div *ngIf="branches.length === 0" class="empty-state">
            No hay sucursales registradas.
        </div>
        <!-- Added (click) to card for edit -->
        <div *ngFor="let b of branches" class="card" (click)="onEdit(b)" style="cursor: pointer;">
          <div class="icon-circle">
             <span class="material-icons">store</span>
          </div>
          <div class="card-content">
             <h3 class="name">{{b.name}}</h3>
             <p class="details">{{b.address}}</p>
          </div>
          <button class="delete-btn" (click)="$event.stopPropagation(); onDelete(b)">
            <span class="material-icons">delete</span>
          </button>
        </div>
      </div>

      <button class="fab" (click)="onAdd()">
        <span class="material-icons">add</span>
      </button>
    </div>
  `,
  styles: [listStyles]
})
export class BranchesComponent implements OnInit, OnDestroy {
  branches: any[] = [];
  isLoading = true;
  error: string | null = null;
  private authSub: Subscription | undefined;

  constructor(
    private auth: AuthService,
    private router: Router,
    private location: Location,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    this.authSub = this.auth.currentUser$.subscribe((user: any) => {
      if (user) {
        this.loadBranches();
      }
    });
  }

  ngOnDestroy() {
    if (this.authSub) this.authSub.unsubscribe();
  }

  goBack() {
    this.location.back();
  }

  async loadBranches() {
    try {
      this.ngZone.run(() => { this.isLoading = true; });

      const { data, error } = await this.auth.client.from('branches').select('*').order('name');

      this.ngZone.run(() => {
        if (error) throw error;
        this.branches = data || [];
        this.isLoading = false;
        this.error = null;
        this.cdr.detectChanges();
      });

    } catch (e: any) {
      this.ngZone.run(() => {
        console.error(e);
        this.error = 'Error cargando sucursales';
        this.isLoading = false;
      });
    }
  }

  onAdd() {
    this.router.navigate(['/main/management/branches/new']);
  }

  onEdit(b: any) {
    this.router.navigate(['/main/management/branches', b.id]);
  }

  async onDelete(b: any) {
    if (!confirm('¿Eliminar sucursal?')) return;
    try {
      const { error } = await this.auth.client.from('branches').delete().eq('id', b.id);
      if (error) throw error;
      this.loadBranches();
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }
}
