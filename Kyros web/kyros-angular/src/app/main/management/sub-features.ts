import { Component, OnInit, OnDestroy, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { AuthService } from '../../auth.service';
import { Subscription } from 'rxjs';
import { Router } from '@angular/router';

// --- Shared Styles for Lists ---
const listStyles = `
  .page-container {
    padding: 28px 32px;
    background: #f5f6fa;
    min-height: 100vh;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }
  .page-header {
    margin-bottom: 24px;
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }
  .back-btn {
    width: 38px; height: 38px;
    background: white;
    border: 1px solid #e8e8e8;
    border-radius: 12px;
    cursor: pointer;
    margin-right: 16px;
    color: #333;
    display: flex; align-items: center; justify-content: center;
    transition: all 0.15s;
  }
  .back-btn:hover { background: #f0f0f0; }
  .page-title {
    font-size: 20px;
    font-weight: 800;
    color: #222;
    margin: 0;
  }

  .list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 16px;
    padding-bottom: 90px;
    max-width: 1200px; /* Usa más ancho de pantalla */
    width: 100%;
  }

  .card {
    background: white;
    padding: 16px 20px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    box-shadow: 0 2px 8px rgba(0,0,0,0.04);
    border: 1px solid #f0f0f0;
    transition: all 0.2s;
  }
  .card:hover {
    box-shadow: 0 4px 16px rgba(0,0,0,0.08);
    transform: translateY(-1px);
  }

  .icon-circle {
    width: 44px; height: 44px;
    background: linear-gradient(135deg, #1976D2, #42a5f5);
    border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    color: white;
    margin-right: 16px;
    flex-shrink: 0;
  }
  .icon-circle .material-icons { font-size: 22px; }

  .card-content { flex: 1; }
  .name { margin: 0 0 2px 0; font-size: 15px; font-weight: 700; color: #222; }
  .details { margin: 0; color: #888; font-size: 13px; font-weight: 500; }

  .details-price {
    color: #1976D2; font-weight: 700; margin-left: 8px;
  }

  .delete-btn {
    width: 36px; height: 36px;
    background: none;
    border: 1px solid transparent;
    border-radius: 10px;
    color: #bbb;
    cursor: pointer;
    padding: 0;
    display: flex; align-items: center; justify-content: center;
    transition: all 0.15s;
    margin-left: 8px;
  }
  .delete-btn:hover {
    background: #fef2f2;
    border-color: #fecaca;
    color: #e53935;
  }

  .fab {
    position: fixed; bottom: 32px; right: 32px;
    width: 56px; height: 56px;
    background: linear-gradient(135deg, #1976D2, #42a5f5);
    color: white;
    border-radius: 16px;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 6px 20px rgba(25, 118, 210, 0.35);
    border: none; cursor: pointer;
    z-index: 9999;
    transition: all 0.2s;
  }
  .fab:hover {
    box-shadow: 0 8px 28px rgba(25, 118, 210, 0.5);
    transform: translateY(-2px);
  }
  .fab .material-icons { font-size: 28px; }

  .loading {
    text-align: center;
    padding: 100px 0;
    color: #999;
    width: 100%;
    display: flex; justify-content: center; align-items: center;
  }
  .error {
    padding: 16px;
    background: #fef2f2;
    color: #c62828;
    border-radius: 12px;
    margin-bottom: 20px;
    border: 1px solid #fecaca;
  }
  .empty-state {
    text-align: center;
    padding: 60px;
    color: #999;
    font-size: 15px;
  }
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
        <div *ngFor="let s of services" class="card" (click)="onEdit(s)" style="cursor: pointer;">
          <div class="icon-circle">
            <span class="material-icons">content_cut</span>
          </div>
          <div class="card-content">
             <h3 class="name">{{s.name}}</h3>
             <p class="details">
                {{s.duration_minutes || s.duration}} min
                <span class="details-price">\${{s.price}}</span>
             </p>
          </div>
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

      const isBranchUser = typeof window !== 'undefined' && localStorage.getItem('userRole') === 'sucursal';
      const branchId = typeof window !== 'undefined' ? localStorage.getItem('branchId') : null;

      let data: any[] = [];
      let error: any = null;

      if (isBranchUser && branchId) {
        // Solo servicios vinculados a esta sucursal
        const res = await this.auth.client
          .from('service_branches')
          .select('service_id, services(*)')
          .eq('branch_id', branchId);
        error = res.error;
        data = (res.data || []).map((sb: any) => sb.services).filter(Boolean);
        data.sort((a: any, b: any) => a.name.localeCompare(b.name));
      } else {
        // Dueño: carga todos los servicios
        const res = await this.auth.client.from('services').select('*').order('name');
        error = res.error;
        data = res.data || [];
      }

      this.ngZone.run(() => {
        if (error) throw error;
        this.services = data;
        this.isLoading = false;
        this.error = null;
        this.cdr.detectChanges();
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
        <h2 class="page-title">{{ selectedBranch ? (selectedBranch.branchName) : 'Selecciona una Sucursal' }}</h2>
      </header>
      
      <div *ngIf="isLoading" class="loading">Cargando...</div>
      <div *ngIf="error" class="error">{{error}}</div>
      
      <!-- State 1: Select Branch -->
      <div *ngIf="!isLoading && !error && !selectedBranch" class="list">
         <div *ngIf="branchGroups.length === 0" class="empty-state">No hay información registrada.</div>
         <div *ngFor="let group of branchGroups" class="card" (click)="selectBranch(group)" style="cursor: pointer;">
             <div class="icon-circle">
                <span class="material-icons">store_mall_directory</span>
             </div>
             <div class="card-content">
                <h3 class="name">{{group.branchName}}</h3>
                <p class="details">{{group.employees.length}} empleado(s)</p>
             </div>
         </div>
      </div>

      <!-- State 2: Employees Grouped by Role -->
      <div *ngIf="!isLoading && !error && selectedBranch" class="groups-container">
        
        <div *ngIf="roleGroups.length === 0" class="empty-state">
            No hay empleados en esta sucursal.
        </div>

        <div *ngFor="let rGroup of roleGroups" class="branch-group">
            <h3 class="branch-title">
               <span class="material-icons" style="color: #4CAF50;">work</span> {{rGroup.roleName}}
            </h3>

            <div class="list" style="padding-bottom: 0;">
                <div *ngFor="let e of rGroup.employees; let i = index" class="card" (click)="onEdit(e)" style="cursor: pointer;">
                  <div class="avatar-circle" [ngClass]="getAvatarColor(i)">
                     {{getInitials(e.first_name, e.last_name)}}
                  </div>
                  <div class="card-content">
                     <h3 class="name">{{e.first_name}} {{e.last_name}}</h3>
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
        </div>
      </div>
      
      <!-- Only show + when inside a branch -->
      <button *ngIf="selectedBranch" class="fab" (click)="onAdd()">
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
    
    .groups-container { padding-bottom: 90px; }
    .branch-group { margin-bottom: 32px; }
    .branch-title { 
       display: flex; align-items: center; gap: 8px; 
       font-size: 17px; font-weight: 800; color: #222; 
       margin: 0 0 16px 0; border-bottom: 2px solid #e8e8e8; padding-bottom: 8px;
    }
    
    /* Dark mode overrides for group title */
    :host-context(.dark-mode) .branch-title { color: #f0f0ee; border-bottom-color: #2a2a28; }
  `]
})
export class EmployeesComponent implements OnInit, OnDestroy {
  branchGroups: any[] = [];
  selectedBranch: any = null;
  roleGroups: any[] = [];
  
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

      const isBranchUser = typeof window !== 'undefined' && localStorage.getItem('userRole') === 'sucursal';
      const branchId = typeof window !== 'undefined' ? localStorage.getItem('branchId') : null;

      if (isBranchUser && branchId) {
        // Usuario de sucursal: cargar solo empleados de su sucursal
        const [empRes, branchRes] = await Promise.all([
          this.auth.client.from('employees').select('*').eq('branch_id', branchId).order('first_name'),
          this.auth.client.from('branches').select('name').eq('id', branchId).single()
        ]);

        this.ngZone.run(() => {
          if (empRes.error) throw empRes.error;
          const branchName = branchRes.data?.name || 'Mi Sucursal';
          const emps = empRes.data || [];
          const group = { branchName, branchId, employees: emps };
          this.branchGroups = [group];
          this.isLoading = false;
          this.error = null;
          // Ir directo a la vista de empleados sin pedir selección de sucursal
          this.selectBranch(group);
          this.cdr.detectChanges();
        });
        return;
      }

      // Dueño: flujo original con selección de sucursal
      const [empRes, branchRes] = await Promise.all([
         this.auth.client.from('employees').select('*').order('first_name'),
         this.auth.client.from('branches').select('*').order('name')
      ]);

      this.ngZone.run(() => {
        if (empRes.error) throw empRes.error;
        if (branchRes.error) throw branchRes.error;

        const branches = branchRes.data || [];
        const emps = empRes.data || [];

        const groups = branches.map(b => ({
            branchName: b.name,
            branchId: b.id,
            employees: emps.filter(e => e.branch_id === b.id)
        }));

        const unassigned = emps.filter(e => !e.branch_id);
        if (unassigned.length > 0) {
            groups.push({
                branchName: 'Sin Sucursal Asignada',
                branchId: null,
                employees: unassigned
            });
        }

        const savedId = sessionStorage.getItem('lastSelectedCategoryBranch');
        const prevSelectedId = savedId !== null ? savedId : (this.selectedBranch ? this.selectedBranch.branchId : undefined);

        this.branchGroups = groups;
        this.isLoading = false;
        this.error = null;
        
        if (prevSelectedId !== undefined) {
           const match = groups.find(g => String(g.branchId) === String(prevSelectedId));
           if (match) this.selectBranch(match);
           else {
               this.selectedBranch = null;
               this.roleGroups = [];
               sessionStorage.removeItem('lastSelectedCategoryBranch');
           }
        }
        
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

  selectBranch(group: any) {
     this.selectedBranch = group;
     if (group.branchId) {
         sessionStorage.setItem('lastSelectedCategoryBranch', group.branchId);
     } else {
         sessionStorage.setItem('lastSelectedCategoryBranch', 'null'); // handle null branch logic
     }
     const rolesMap: any = {};
     (group.employees || []).forEach((e: any) => {
         const r = e.role || 'Estilista';
         if (!rolesMap[r]) rolesMap[r] = [];
         rolesMap[r].push(e);
     });
     this.roleGroups = Object.keys(rolesMap).map(k => ({ roleName: k, employees: rolesMap[k] }));
  }

  goBack() {
    const isBranchUser = typeof window !== 'undefined' && localStorage.getItem('userRole') === 'sucursal';
    if (isBranchUser) {
      // Branch users skip the picker screen — go straight to management index
      this.router.navigate(['/main/management']);
      return;
    }
    // Owner: toggle between employees list and branch picker
    if (this.selectedBranch) {
        this.selectedBranch = null;
        this.roleGroups = [];
        sessionStorage.removeItem('lastSelectedCategoryBranch');
    } else {
        sessionStorage.removeItem('lastSelectedCategoryBranch');
        this.location.back();
    }
  }

  onAdd() {
    const bId = this.selectedBranch?.branchId;
    if (bId) {
        this.router.navigate(['/main/management/employees/new'], { queryParams: { branchId: bId } });
    } else {
        this.router.navigate(['/main/management/employees/new']);
    }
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
