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
                    <option value="" disabled selected>Cargo</option>
                    <option *ngFor="let r of roles" [value]="r">{{r}}</option>
                </select>
                <button class="icon-btn" (click)="openRoleManager()" title="Gestionar Cargos">
                    <span class="material-icons" style="font-size: 20px; color: #673AB7;">settings</span>
                </button>
            </div>
        </div>

        <!-- Sucursal -->
        <div class="form-group">
            <div class="input-wrapper">
                <span class="material-icons icon">store</span>
                <select [(ngModel)]="branchId" class="input no-border">
                    <option value="" disabled selected>Sucursal</option>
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
    .page-container { background: #fdfafc; min-height: 100vh; display: flex; flex-direction: column; }
    .header { padding: 16px; display: flex; align-items: center; background: white; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
    .back-btn { background: none; border: none; cursor: pointer; margin-right: 16px; color: #333; padding: 0; }
    .title { margin: 0; font-size: 20px; font-weight: bold; color: #333; }
    
    .form-content { padding: 20px; max-width: 600px; margin: 0 auto; width: 100%; box-sizing: border-box; }
    
    .form-group { margin-bottom: 16px; }
    .input-wrapper { 
        display: flex; align-items: center; background: white; 
        border: 1px solid #e0e0e0; border-radius: 8px; padding: 0 12px;
        transition: border-color 0.2s;
    }
    .input-wrapper:focus-within { border-color: #673AB7; }
    
    .icon { color: #555; margin-right: 12px; }
    .input { width: 100%; padding: 14px 0; border: none; font-size: 16px; outline: none; background: transparent; color: #333; }
    .no-border { border: none; }
    
    .icon-btn { 
        background: #f0ebf8; border: none; border-radius: 50%; width: 32px; height: 32px; 
        display: flex; align-items: center; justify-content: center; cursor: pointer; margin-left: 8px;
    }

    .row { display: flex; gap: 12px; }
    .col { flex: 1; }
    
    .section-title { font-size: 16px; font-weight: bold; margin: 24px 0 12px; color: #333; }
    
    .color-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; justify-items: center; }
    .color-circle { 
        width: 48px; height: 48px; border-radius: 50%; cursor: pointer; 
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.2s;
    }
    .color-circle:hover { transform: scale(1.1); }
    .color-circle.selected { border: 3px solid #000; }
    .check-icon { color: white; font-weight: bold; text-shadow: 0 1px 2px rgba(0,0,0,0.3); }

    .btn-primary { 
        width: 100%; padding: 16px; background: #673AB7; color: white; 
        border: none; border-radius: 30px; font-size: 16px; font-weight: bold; 
        cursor: pointer; margin-top: 32px; 
    }

    /* Modal Styles */
    .modal-overlay {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0,0,0,0.5); z-index: 100;
        display: flex; align-items: center; justify-content: center;
    }
    .modal-card {
        background: white; width: 90%; max-width: 400px; border-radius: 16px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.2); overflow: hidden;
    }
    .modal-header {
        padding: 16px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center;
    }
    .modal-header h3 { margin: 0; font-size: 18px; color: #333; }
    .close-btn { background: none; border: none; cursor: pointer; color: #666; }
    
    .modal-body { padding: 16px; max-height: 400px; overflow-y: auto; }
    
    .add-role-row { display: flex; gap: 8px; margin-bottom: 16px; }
    .input-small { 
        flex: 1; padding: 10px; border: 1px solid #ddd; border-radius: 8px; outline: none; 
    }
    .setup-btn {
        background: #673AB7; color: white; border: none; border-radius: 8px; width: 40px; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
    }
    .setup-btn:disabled { background: #ccc; cursor: not-allowed; }

    .roles-list { display: flex; flex-direction: column; gap: 8px; }
    .role-item {
        display: flex; justify-content: space-between; align-items: center;
        padding: 12px; background: #f9f9f9; border-radius: 8px;
    }
    .delete-btn { background: none; border: none; color: #F44336; cursor: pointer; }
    .empty-state { text-align: center; color: #999; padding: 20px; font-style: italic; }

    .modal-footer { padding: 16px; border-top: 1px solid #eee; text-align: right; }
    .btn-secondary-small {
        background: white; border: 1px solid #ddd; padding: 8px 16px; border-radius: 20px; cursor: pointer; font-weight: 500; color: #333;
    }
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

    branches: any[] = [];

    // Roles Management
    roles: string[] = [];
    showRoleManager = false;
    newRoleName = '';

    colors = [
        '#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5',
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
            const payload = {
                first_name: this.firstName,
                last_name: this.lastName,
                role: this.role,
                branch_id: this.branchId || null,
                phone: this.phone || null,
                color: this.selectedColor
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
