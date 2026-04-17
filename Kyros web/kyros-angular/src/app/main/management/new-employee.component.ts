import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { ActivatedRoute } from '@angular/router';

@Component({
    selector: 'app-new-employee',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="page-container">
      <header class="header">
        <button class="back-btn" (click)="goBack()">
          <span class="material-icons">arrow_back</span>
        </button>
        <h2 class="title">{{ isEditing ? 'Editar Empleado' : 'Nuevo Empleado' }}</h2>
      </header>
      
      <div class="form-content">
        <!-- Row: First Name & Last Name -->
        <div class="row">
           <div class="form-group col">
               <div class="input-wrapper">
                   <span class="material-icons icon">person</span>
                   <input type="text" [(ngModel)]="firstName" placeholder="Nombre" class="input no-border">
               </div>
           </div>
           <div class="form-group col">
               <div class="input-wrapper">
                   <input type="text" [(ngModel)]="lastName" placeholder="Apellido" class="input no-border">
               </div>
           </div>
        </div>

        <!-- Cargo (Role) with Manage Button -->
        <div class="form-group">
            <div class="input-wrapper" style="padding-right: 4px;">
                <span class="material-icons icon">work</span>
                <select [(ngModel)]="role" class="input no-border" style="flex: 1;">
                    <option value="" disabled selected hidden>Cargo</option>
                    <option *ngFor="let r of roles" [value]="r">{{r}}</option>
                </select>
                <button class="icon-btn" (click)="openRoleManager()" title="Gestionar Cargos">
                    <span class="material-icons" style="font-size: 20px; color: #1976D2;">settings</span>
                </button>
            </div>
        </div>

        <!-- Sucursal -->
        <div class="form-group" *ngIf="!isPreassignedBranch">
            <div class="input-wrapper">
                <span class="material-icons icon">store</span>
                <select [(ngModel)]="branchId" class="input no-border">
                    <option value="" disabled selected hidden>Sucursal</option>
                    <option *ngFor="let b of branches" [value]="b.id">{{b.name}}</option>
                </select>
            </div>
        </div>

        <!-- Teléfono -->
        <div class="form-group">
            <div class="input-wrapper">
                <span class="material-icons icon">phone</span>
                <input type="tel" [(ngModel)]="phone" placeholder="Teléfono" class="input no-border">
            </div>
        </div>
        
        <!-- Color Identificador -->
        <h3 class="section-title">Color Identificador</h3>
        <div class="color-grid">
            <div *ngFor="let c of colors" 
                 class="color-circle" 
                 [style.background-color]="c"
                 [class.selected]="selectedColor === c"
                 (click)="selectColor(c)">
                 <span *ngIf="selectedColor === c" class="material-icons check-icon">check</span>
            </div>
        </div>
        
        <button class="btn-primary" (click)="save()">{{ isEditing ? 'Actualizar Empleado' : 'Crear Empleado' }}</button>
      </div>

      <!-- Manage Roles Modal -->
      <div class="modal-overlay" *ngIf="showRoleManager">
          <div class="modal-card">
              <div class="modal-header">
                  <h3>Gestionar Cargos</h3>
                  <button class="close-btn" (click)="closeRoleManager()">
                      <span class="material-icons">close</span>
                  </button>
              </div>
              <div class="modal-body">
                  <div class="add-role-row">
                      <input type="text" [(ngModel)]="newRoleName" placeholder="Nuevo cargo..." class="input-small">
                      <button class="setup-btn" [disabled]="!newRoleName" (click)="addRole()">
                          <span class="material-icons">add</span>
                      </button>
                  </div>
                  
                  <div class="roles-list">
                      <div class="role-item" *ngFor="let r of roles">
                          <span>{{r}}</span>
                          <button class="delete-btn" (click)="deleteRole(r)">
                              <span class="material-icons">delete</span>
                          </button>
                      </div>
                      <div *ngIf="roles.length === 0" class="empty-state">No hay cargos personalizados.</div>
                  </div>
              </div>
              <div class="modal-footer">
                  <button class="btn-secondary-small" (click)="closeRoleManager()">Cerrar</button>
              </div>
          </div>
      </div>

    </div>
  `,
    styles: [`
    .page-container {
      background: #f5f6fa;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    .header {
      padding: 20px 32px;
      display: flex;
      align-items: center;
      background: white;
      border-bottom: 1px solid #f0f0f0;
    }
    .back-btn {
      width: 38px; height: 38px;
      background: #f5f6fa;
      border: 1px solid #e8e8e8;
      border-radius: 12px;
      cursor: pointer;
      margin-right: 16px;
      color: #333;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s;
    }
    .back-btn:hover { background: #e8e8e8; }
    .title { margin: 0; font-size: 18px; font-weight: 800; color: #222; }

    .form-content {
      padding: 28px 32px;
      max-width: 600px;
      width: 100%;
      box-sizing: border-box;
    }

    .form-group { margin-bottom: 14px; }
    .input-wrapper {
      display: flex;
      align-items: center;
      background: white;
      border: 1px solid #e8e8e8;
      border-radius: 12px;
      padding: 0 16px;
      transition: all 0.2s;
      box-shadow: 0 1px 4px rgba(0,0,0,0.03);
    }
    .input-wrapper:focus-within {
      border-color: #1976D2;
      box-shadow: 0 0 0 3px rgba(25, 118, 210, 0.1);
    }
    .icon { color: #999; margin-right: 12px; font-size: 20px; }
    .input {
      width: 100%;
      padding: 14px 0;
      border: none;
      font-size: 15px;
      outline: none;
      background: transparent;
      color: #333;
      font-family: inherit;
    }
    .no-border { border: none; }
    .input::placeholder { color: #bbb; }

    .icon-btn {
      background: #e3f2fd;
      border: none;
      border-radius: 10px;
      width: 34px; height: 34px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
      margin-left: 8px;
      transition: background 0.15s;
    }
    .icon-btn:hover { background: #bbdefb; }

    .row { display: flex; gap: 12px; }
    .col { flex: 1; }

    .section-title {
      font-size: 15px;
      font-weight: 700;
      margin: 24px 0 14px;
      color: #333;
    }

    .color-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 10px;
      justify-items: center;
    }
    .color-circle {
      width: 40px; height: 40px;
      border-radius: 12px;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.2s;
      border: 2px solid transparent;
    }
    .color-circle:hover { transform: scale(1.12); }
    .color-circle.selected {
      border-color: #222;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      transform: scale(1.12);
    }
    .check-icon { color: white; font-size: 20px; font-weight: bold; text-shadow: 0 1px 3px rgba(0,0,0,0.3); }

    .btn-primary {
      width: 100%;
      padding: 16px;
      background: linear-gradient(135deg, #1976D2, #42a5f5);
      color: white;
      border: none;
      border-radius: 14px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      margin-top: 28px;
      transition: all 0.2s;
      box-shadow: 0 4px 15px rgba(25, 118, 210, 0.3);
    }
    .btn-primary:hover {
      box-shadow: 0 6px 20px rgba(25, 118, 210, 0.5);
      transform: translateY(-1px);
    }

    /* Modal Styles */
    .modal-overlay {
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.4);
      backdrop-filter: blur(4px);
      z-index: 100;
      display: flex; align-items: center; justify-content: center;
    }
    .modal-card {
      background: white;
      width: 90%; max-width: 420px;
      border-radius: 20px;
      box-shadow: 0 16px 48px rgba(0,0,0,0.15);
      overflow: hidden;
    }
    .modal-header {
      padding: 20px 24px;
      border-bottom: 1px solid #f0f0f0;
      display: flex; justify-content: space-between; align-items: center;
    }
    .modal-header h3 { margin: 0; font-size: 17px; font-weight: 800; color: #222; }
    .close-btn {
      width: 32px; height: 32px;
      background: #f5f6fa;
      border: none;
      border-radius: 10px;
      cursor: pointer;
      color: #666;
      display: flex; align-items: center; justify-content: center;
      transition: background 0.15s;
    }
    .close-btn:hover { background: #e8e8e8; }

    .modal-body { padding: 20px 24px; max-height: 350px; overflow-y: auto; }

    .add-role-row { display: flex; gap: 8px; margin-bottom: 16px; }
    .input-small {
      flex: 1;
      padding: 12px 14px;
      border: 1px solid #e8e8e8;
      border-radius: 12px;
      outline: none;
      font-size: 14px;
      font-family: inherit;
      transition: border-color 0.2s;
    }
    .input-small:focus { border-color: #1976D2; }
    .setup-btn {
      background: linear-gradient(135deg, #1976D2, #42a5f5);
      color: white;
      border: none;
      border-radius: 12px;
      width: 44px;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s;
    }
    .setup-btn:hover { box-shadow: 0 2px 8px rgba(25,118,210,0.3); }
    .setup-btn:disabled { background: #e0e0e0; cursor: not-allowed; box-shadow: none; }

    .roles-list { display: flex; flex-direction: column; gap: 6px; }
    .role-item {
      display: flex; justify-content: space-between; align-items: center;
      padding: 12px 14px;
      background: #f5f6fa;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }
    .delete-btn {
      width: 32px; height: 32px;
      background: none;
      border: 1px solid transparent;
      border-radius: 8px;
      color: #bbb;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s;
      padding: 0;
    }
    .delete-btn:hover {
      background: #fef2f2;
      border-color: #fecaca;
      color: #e53935;
    }
    .empty-state { text-align: center; color: #bbb; padding: 20px; font-size: 14px; }

    .modal-footer {
      padding: 16px 24px;
      border-top: 1px solid #f0f0f0;
      text-align: right;
    }
    .btn-secondary-small {
      background: white;
      border: 1px solid #e0e0e0;
      padding: 10px 20px;
      border-radius: 12px;
      cursor: pointer;
      font-weight: 600;
      color: #555;
      font-size: 14px;
      transition: all 0.15s;
    }
    .btn-secondary-small:hover { background: #f5f5f5; }

    /* --- DARK MODE OVERRIDES --- */
    :host-context(.dark-mode) .page-container { background: #151514 !important; }
    :host-context(.dark-mode) .header { background: #151514 !important; border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .back-btn { 
        background: #1e1e1c !important; 
        border-color: #2a2a28 !important; 
        color: #f0f0ee !important; 
    }
    :host-context(.dark-mode) .title { color: #f0f0ee !important; }
    :host-context(.dark-mode) .section-title { color: #f0f0ee !important; }
    
    :host-context(.dark-mode) .input-wrapper { 
        background: #1e1e1c !important; 
        border-color: #2a2a28 !important; 
        box-shadow: 0 1px 4px rgba(0,0,0,0.2) !important; 
    }
    :host-context(.dark-mode) .input { color: #f0f0ee !important; }
    :host-context(.dark-mode) .input::placeholder { color: #666664 !important; }
    
    :host-context(.dark-mode) .icon-btn { background: #1a1a18 !important; }
    :host-context(.dark-mode) .icon-btn:hover { background: #2a2a28 !important; }
    
    :host-context(.dark-mode) .color-circle.selected { border-color: #f0f0ee !important; }
    
    /* Native select and option styling */
    :host-context(.dark-mode) select.input {
        background-color: #1e1e1c !important;
        color: #f0f0ee !important;
    }
    :host-context(.dark-mode) select.input option {
        background-color: #1e1e1c !important;
        color: #f0f0ee !important;
    }
    :host-context(.dark-mode) select.input option:disabled {
        background-color: #1e1e1c !important;
        color: #666664 !important;
    }

    /* Modal Dark Mode */
    :host-context(.dark-mode) .modal-card { background: #1e1e1c !important; border: 1px solid #2a2a28 !important; }
    :host-context(.dark-mode) .modal-header { border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .modal-header h3 { color: #f0f0ee !important; }
    :host-context(.dark-mode) .close-btn { background: #151514 !important; color: #f0f0ee !important; }
    :host-context(.dark-mode) .input-small { background: #151514 !important; color: #f0f0ee !important; border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .role-item { background: #151514 !important; color: #f0f0ee !important; }
    :host-context(.dark-mode) .modal-footer { border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .btn-secondary-small { background: #151514 !important; color: #f0f0ee !important; border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .btn-secondary-small:hover { background: #1e1e1c !important; }
    :host-context(.dark-mode) .empty-state { color: #666664 !important; }
  `]
})
export class NewEmployeeComponent implements OnInit {
    firstName = '';
    lastName = '';
    role = '';
    branchId = '';
    phone = '';
    selectedColor = '#F44336'; // Default red
    isEditing = false;
    employeeId: string | null = null;
    isPreassignedBranch = false;

    branches: any[] = [];

    // Roles Management
    roles: string[] = [];
    showRoleManager = false;
    newRoleName = '';

    colors = [
        '#F44336', '#E91E63', '#9C27B0', '#1976D2', '#3F51B5',
        '#2196F3', '#03A9F4', '#00BCD4', '#009688', '#4CAF50',
        '#8BC34A', '#CDDC39', '#FFEB3B', '#FFC107', '#FF9800',
        '#FF5722', '#795548', '#9E9E9E', '#607D8B'
    ];

    constructor(
        private auth: AuthService,
        private location: Location,
        private route: ActivatedRoute,
        private ngZone: NgZone,
        private cdr: ChangeDetectorRef
    ) { }

    async ngOnInit() {
        // Load branches
        const branchRes = await this.auth.client.from('branches').select('id, name').order('name');

        // Load Roles
        await this.loadRoles();

        this.ngZone.run(() => {
            this.branches = branchRes.data || [];
            this.cdr.detectChanges();
        });

        // Check for Preassigned Branch from Query Param
        const branchParam = this.route.snapshot.queryParamMap.get('branchId');
        if (branchParam) {
            this.branchId = branchParam;
            this.isPreassignedBranch = true;
        }

        // Check for ID
        const id = this.route.snapshot.paramMap.get('id');
        if (id) {
            this.isEditing = true;
            this.employeeId = id;
            this.loadEmployee(id);
        }
    }

    async loadRoles() {
        const { data } = await this.auth.client.from('job_roles').select('name').order('name');
        this.ngZone.run(() => {
            if (data) {
                this.roles = data.map((d: any) => d.name);
            }
            this.cdr.detectChanges();
        });
    }

    async loadEmployee(id: string) {
        try {
            const { data, error } = await this.auth.client.from('employees').select('*').eq('id', id).single();
            this.ngZone.run(() => {
                if (error) throw error;
                if (data) {
                    this.firstName = data.first_name;
                    this.lastName = data.last_name;
                    this.role = data.role;
                    this.branchId = data.branch_id || '';
                    this.phone = data.phone || '';
                    this.selectedColor = data.color || this.colors[0];

                    // If role exists in data but not in loaded list (legacy or recently added), add it temporarily
                    if (this.role && !this.roles.includes(this.role)) {
                        this.roles = [...this.roles, this.role];
                    }

                    this.cdr.detectChanges();
                }
            });
        } catch (e: any) {
            console.error('Error loading employee', e);
        }
    }

    selectColor(c: string) {
        this.selectedColor = c;
    }

    goBack() {
        this.location.back();
    }

    // Role Manager Logic
    openRoleManager() {
        this.showRoleManager = true;
    }

    closeRoleManager() {
        this.showRoleManager = false;
        this.newRoleName = '';
        this.loadRoles(); // Refresh to ensure sync
    }

    async addRole() {
        if (!this.newRoleName.trim()) return;
        const name = this.newRoleName.trim();

        try {
            // Need user_id for RLS usually, Supabase Auth handles it on backend if configured but table might need it.
            // Mobile code sends user_id. We'll get it from auth service.
            const user = this.auth.currentUserValue;
            if (!user) return alert('No autenticado');

            const { error } = await this.auth.client.from('job_roles').insert({
                name: name,
                user_id: user.id
            });

            this.ngZone.run(() => {
                if (error) throw error;
                this.newRoleName = '';
                this.loadRoles();
            });
        } catch (e: any) {
            this.ngZone.run(() => alert('Error al agregar cargo: ' + e.message));
        }
    }

    async deleteRole(info: string) {
        if (!confirm('¿Seguro que deseas eliminar el cargo "' + info + '"?')) return;

        try {
            const { error } = await this.auth.client.from('job_roles').delete().eq('name', info);
            this.ngZone.run(() => {
                if (error) throw error;
                this.loadRoles();
            });
        } catch (e: any) {
            this.ngZone.run(() => alert('Error al eliminar: ' + e.message));
        }
    }

    async save() {
        if (!this.firstName || !this.lastName || !this.role) {
            return alert('Por favor completa los campos principales (Nombre, Apellido, Cargo)');
        }

        try {
            const user = this.auth.currentUserValue;
            if (!user) return alert('No autenticado');

            const payload = {
                first_name: this.firstName,
                last_name: this.lastName,
                role: this.role,
                branch_id: this.branchId || null,
                phone: this.phone || null,
                color: this.selectedColor,
                user_id: user.id
            };

            let error;
            if (this.isEditing && this.employeeId) {
                const res = await this.auth.client.from('employees').update(payload).eq('id', this.employeeId);
                error = res.error;
            } else {
                const res = await this.auth.client.from('employees').insert(payload);
                error = res.error;
            }

            this.ngZone.run(() => {
                if (error) throw error;
                alert(this.isEditing ? 'Empleado actualizado exitosamente' : 'Empleado creado exitosamente');
                this.goBack();
            });

        } catch (e: any) {
            this.ngZone.run(() => alert('Error: ' + e.message));
        }
    }
}
