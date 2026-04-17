import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { ActivatedRoute } from '@angular/router';

@Component({
    selector: 'app-new-service',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="page-container">
      <header class="header">
        <button class="back-btn" (click)="goBack()">
          <span class="material-icons">arrow_back</span>
        </button>
        <h2 class="title">{{ isEditing ? 'Editar Servicio' : 'Nuevo Servicio' }}</h2>
      </header>
      
      <div class="form-content">
        <!-- Nombre -->
        <div class="form-group">
            <div class="input-wrapper">
                <span class="material-icons icon">content_cut</span>
                <input type="text" [(ngModel)]="name" placeholder="Nombre del Servicio" class="input no-border">
            </div>
        </div>

        <!-- Precio -->
        <div class="form-group">
            <div class="input-wrapper">
                <span class="material-icons icon">attach_money</span>
                <input type="number" [(ngModel)]="price" placeholder="Precio" class="input no-border">
            </div>
        </div>

        <!-- Duración -->
        <div class="form-group">
            <div class="input-wrapper">
                <span class="material-icons icon">timer</span>
                <input type="number" [(ngModel)]="duration" placeholder="Duración (minutos)" class="input no-border">
            </div>
        </div>
        
        <!-- Rol Requerido -->
        <h3 class="section-title">Rol que puede atender este servicio</h3>
        <div class="form-group">
            <div class="input-wrapper">
                <span class="material-icons icon">work</span>
                <select [(ngModel)]="selectedJobRoleId" class="input no-border">
                    <option [ngValue]="null" disabled selected hidden>Selecciona un rol</option>
                    <option *ngFor="let r of jobRoles" [value]="r.id">{{r.name}}</option>
                </select>
            </div>
        </div>

        <h3 class="section-title">Disponibilidad en Sucursales</h3>
        
        <div class="branches-list">
            <div *ngFor="let b of branches" class="branch-item">
                <div class="branch-info">
                    <div class="branch-name">{{b.name}}</div>
                    <div class="branch-address">{{b.address}}</div>
                </div>
                <!-- Checkbox manual custom -->
                <div class="checkbox" [class.checked]="b.selected" (click)="toggleBranch(b)">
                    <span class="material-icons" *ngIf="b.selected">check</span>
                </div>
            </div>
        </div>
        
        <button class="btn-primary" (click)="save()">{{ isEditing ? 'Actualizar Servicio' : 'Crear Servicio' }}</button>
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
    .input::placeholder { color: #bbb; }

    .section-title {
      font-size: 15px;
      font-weight: 700;
      margin: 24px 0 14px;
      color: #333;
    }

    .branch-item {
      background: white;
      border: 1px solid #f0f0f0;
      border-radius: 12px;
      padding: 14px 18px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: all 0.15s;
      box-shadow: 0 1px 4px rgba(0,0,0,0.03);
    }
    .branch-item:hover {
      border-color: #e0e0e0;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }
    .branch-name { font-weight: 700; font-size: 14px; color: #222; }
    .branch-address { font-size: 12px; color: #999; margin-top: 3px; }

    .checkbox {
      width: 26px; height: 26px;
      border: 2px solid #d0d0d0;
      border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
      transition: all 0.2s;
      flex-shrink: 0;
    }
    .checkbox.checked {
      background: #1976D2;
      border-color: #1976D2;
      color: white;
    }
    .checkbox .material-icons { font-size: 18px; }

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
      margin-top: 24px;
      transition: all 0.2s;
      box-shadow: 0 4px 15px rgba(25, 118, 210, 0.3);
      letter-spacing: 0.5px;
    }
    .btn-primary:hover {
      box-shadow: 0 6px 20px rgba(25, 118, 210, 0.5);
      transform: translateY(-1px);
    }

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
    
    :host-context(.dark-mode) .branch-item { 
        background: #1e1e1c !important; 
        border-color: #2a2a28 !important; 
        box-shadow: 0 1px 4px rgba(0,0,0,0.2) !important; 
    }
    :host-context(.dark-mode) .branch-name { color: #f0f0ee !important; }
    :host-context(.dark-mode) .branch-address { color: #888886 !important; }
    :host-context(.dark-mode) .checkbox { border-color: #3a3a38 !important; }
    :host-context(.dark-mode) .checkbox.checked { border-color: #1976D2 !important; }
    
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
  `]
})
export class NewServiceComponent implements OnInit {
    name = '';
    price: number | null = null;
    duration: number | null = null;
    isEditing = false;
    serviceId: string | null = null;
    selectedJobRoleId: string | null = null;

    branches: any[] = [];
    jobRoles: any[] = [];

    constructor(
        private auth: AuthService,
        private location: Location,
        private route: ActivatedRoute,
        private ngZone: NgZone,
        private cdr: ChangeDetectorRef
    ) { }

    async ngOnInit() {
        // Load branches and roles to select
        await Promise.all([
            this.loadBranches(),
            this.loadRoles()
        ]);

        // Check for ID
        const id = this.route.snapshot.paramMap.get('id');
        if (id) {
            this.isEditing = true;
            this.serviceId = id;
            this.loadService(id);
        }
    }

    async loadRoles() {
        try {
            const { data, error } = await this.auth.client.from('job_roles').select('id, name').order('name');
            this.ngZone.run(() => {
                this.jobRoles = data || [];
                this.cdr.detectChanges();
            });
        } catch (e) {
            console.error(e);
        }
    }

    async loadBranches() {
        try {
            const { data, error } = await this.auth.client.from('branches').select('*').order('name');
            this.ngZone.run(() => {
                this.branches = (data || []).map(b => ({ ...b, selected: false }));
                this.cdr.detectChanges();
            });
        } catch (e) {
            console.error(e);
        }
    }

    async loadService(id: string) {
        try {
            // Load Service Data
            const { data, error } = await this.auth.client.from('services').select('*').eq('id', id).single();
            if (error) throw error;

            // Load Linked Branches
            const { data: linkedData, error: linkError } = await this.auth.client
                .from('service_branches')
                .select('branch_id')
                .eq('service_id', id);

            this.ngZone.run(() => {
                if (data) {
                    this.name = data.name;
                    this.price = data.price;
                    // Correct Key: duration_minutes
                    this.duration = data.duration_minutes || data.duration;
                    this.selectedJobRoleId = data.job_role_id || null;

                    // Update selected state of branches
                    if (linkedData) {
                        const linkedIds = new Set(linkedData.map((l: any) => l.branch_id));
                        this.branches.forEach(b => {
                            if (linkedIds.has(b.id)) {
                                b.selected = true;
                            }
                        });
                    }

                    this.cdr.detectChanges();
                }
            });
        } catch (e: any) {
            console.error('Error loading service', e);
        }
    }

    goBack() {
        this.location.back();
    }

    toggleBranch(b: any) {
        b.selected = !b.selected;
    }

    async save() {
        if (!this.name || !this.price || !this.duration) {
            return alert('Por favor completa todos los campos');
        }

        try {
            let data: any, error: any;

            const payload: any = {
                name: this.name,
                price: this.price,
                duration_minutes: this.duration, // Correct DB column
                job_role_id: this.selectedJobRoleId
            };

            const user = this.auth.currentUserValue;
            if (user) {
                // @ts-ignore
                payload['user_id'] = user.id;
            }

            if (this.isEditing && this.serviceId) {
                const res = await this.auth.client.from('services').update(payload).eq('id', this.serviceId).select().single();
                data = res.data;
                error = res.error;
            } else {
                const res = await this.auth.client.from('services').insert(payload).select().single();
                data = res.data;
                error = res.error;
            }

            if (error) throw error;

            const newServiceId = data.id;

            // Handle Branches Link (M:N)
            // 1. Delete existing
            if (this.isEditing) {
                await this.auth.client.from('service_branches').delete().eq('service_id', newServiceId);
            }

            // 2. Insert new
            const selectedBranches = this.branches.filter(b => b.selected);
            if (selectedBranches.length > 0) {
                const links = selectedBranches.map(b => ({
                    branch_id: b.id,
                    service_id: newServiceId
                }));
                const linkRes = await this.auth.client.from('service_branches').insert(links);
                if (linkRes.error) console.error('Error linking branches', linkRes.error);
            }

            this.ngZone.run(() => {
                alert(this.isEditing ? 'Servicio actualizado exitosamente' : 'Servicio creado exitosamente');
                this.goBack();
            });

        } catch (e: any) {
            this.ngZone.run(() => alert('Error: ' + e.message));
        }
    }
}
