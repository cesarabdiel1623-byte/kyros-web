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
    .page-container { background: #f8f9fa; min-height: 100vh; display: flex; flex-direction: column; }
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
    .icon { color: #757575; margin-right: 12px; font-size: 20px; }
    .input { width: 100%; padding: 14px 0; border: none; font-size: 16px; outline: none; background: transparent; color: #333; }
    .no-border { border: none; }
    .input::placeholder { color: #999; }

    .section-title { font-size: 16px; font-weight: bold; margin: 20px 0 12px; color: #333; }

    .branch-item { 
        background: #fdf2fd; /* Light purple tint from screenshot */
        border-radius: 8px; padding: 16px; margin-bottom: 12px;
        display: flex; justify-content: space-between; align-items: center;
    }
    .branch-name { font-weight: 600; font-size: 16px; color: #333; }
    .branch-address { font-size: 12px; color: #666; margin-top: 4px; }
    
    .checkbox {
        width: 24px; height: 24px; border: 2px solid #666; border-radius: 4px;
        display: flex; align-items: center; justify-content: center; cursor: pointer;
        transition: all 0.2s;
    }
    .checkbox.checked {
        background: #673AB7; border-color: #673AB7; color: white;
    }
    .checkbox .material-icons { font-size: 18px; }

    .btn-primary { width: 100%; padding: 16px; background: #673AB7; color: white; border: none; border-radius: 30px; font-size: 16px; font-weight: bold; cursor: pointer; margin-top: 20px; }
  `]
})
export class NewServiceComponent implements OnInit {
    name = '';
    price: number | null = null;
    duration: number | null = null;
    isEditing = false;
    serviceId: string | null = null;

    branches: any[] = [];

    constructor(
        private auth: AuthService,
        private location: Location,
        private route: ActivatedRoute,
        private ngZone: NgZone,
        private cdr: ChangeDetectorRef
    ) { }

    async ngOnInit() {
        // Load branches to select
        await this.loadBranches(); // Wait for branches to be ready before loading service data

        // Check for ID
        const id = this.route.snapshot.paramMap.get('id');
        if (id) {
            this.isEditing = true;
            this.serviceId = id;
            this.loadService(id);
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

            const payload = {
                name: this.name,
                price: this.price,
                duration_minutes: this.duration // Correct DB column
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
