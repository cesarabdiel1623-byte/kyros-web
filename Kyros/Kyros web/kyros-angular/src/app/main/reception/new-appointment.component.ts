import { Component, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-new-appointment',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <header class="header">
        <button class="back-btn" (click)="goBack()">
          <span class="material-icons">arrow_back</span>
        </button>
        <h2 class="title">{{ isWalkIn ? 'Visita Rápida' : 'Nueva Cita' }}</h2>
      </header>

      <div class="form-content">
        <!-- Sucursal -->
        <div class="form-group">
          <label>Sucursal</label>
          <div class="input-wrapper">
             <span class="material-icons icon">store</span>
             <select [(ngModel)]="selectedBranchId" class="input no-border">
               <option *ngFor="let b of branches" [value]="b.id">{{b.name}}</option>
             </select>
          </div>
        </div>

        <!-- Cliente -->
        <div class="form-group">
          <label>Cliente</label>
           <div class="input-wrapper">
             <span class="material-icons icon">person</span>
             <input type="text" [(ngModel)]="clientName" placeholder="Nombre del Cliente" class="input no-border">
           </div>
        </div>

        <!-- Teléfono -->
        <div class="form-group">
          <label>Teléfono (Opcional)</label>
           <div class="input-wrapper">
             <span class="material-icons icon">phone</span>
             <input type="tel" [(ngModel)]="clientPhone" placeholder="Teléfono" class="input no-border">
           </div>
        </div>

        <!-- Servicio -->
        <div class="form-group">
          <label>Servicio</label>
           <div class="input-wrapper">
             <span class="material-icons icon">content_cut</span>
             <select [(ngModel)]="selectedServiceId" class="input no-border">
               <option value="" disabled selected>Selecciona un servicio</option>
               <option *ngFor="let s of services" [value]="s.id">{{s.name}} - \${{s.price}}</option>
             </select>
           </div>
        </div>
        
        <!-- Estilista (Opcional) -->
        <div class="form-group">
          <label>Estilista (Opcional)</label>
           <div class="input-wrapper">
             <span class="material-icons icon">badge</span>
             <select [(ngModel)]="selectedEmployeeId" class="input no-border">
               <option [ngValue]="null">Cualquiera</option>
               <option *ngFor="let e of employees" [value]="e.id">{{e.first_name}} {{e.last_name}}</option>
             </select>
           </div>
        </div>

        <!-- Fecha y Hora -->
        <div class="row">
            <div class="form-group col">
                <label>Fecha</label>
                <div class="input-wrapper">
                    <span class="material-icons icon">calendar_today</span>
                    <input type="date" [(ngModel)]="date" class="input no-border">
                </div>
            </div>
            <div class="form-group col">
                <label>Hora</label>
                <div class="input-wrapper">
                    <span class="material-icons icon">schedule</span>
                    <input type="time" [(ngModel)]="time" class="input no-border">
                </div>
            </div>
        </div>

        <!-- Notas -->
        <div class="form-group">
           <label>Notas Adicionales</label>
           <div class="input-wrapper">
             <span class="material-icons icon">note</span>
             <textarea [(ngModel)]="notes" placeholder="Agrega notas aqui..." class="input no-border" rows="3"></textarea>
           </div>
        </div>

        <button class="btn-primary" (click)="save()">
            {{ isWalkIn ? 'Registrar Visita' : 'Crear Cita' }}
        </button>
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
    .form-group label { display: block; font-size: 14px; color: #666; margin-bottom: 8px; font-weight: 500; }
    
    .input-wrapper { 
        display: flex; align-items: center; background: white; 
        border: 1px solid #e0e0e0; border-radius: 8px; padding: 0 12px;
        transition: border-color 0.2s;
    }
    .input-wrapper:focus-within { border-color: #673AB7; }
    
    .icon { color: #757575; margin-right: 12px; font-size: 20px; }
    
    .input { width: 100%; padding: 14px 0; border: none; font-size: 16px; outline: none; background: transparent; color: #333; }
    .input::placeholder { color: #9e9e9e; }
    .no-border { border: none; }
    
    .row { display: flex; gap: 16px; }
    .col { flex: 1; }

    .btn-primary { width: 100%; padding: 16px; background: #673AB7; color: white; border: none; border-radius: 30px; font-size: 16px; font-weight: bold; cursor: pointer; margin-top: 10px; box-shadow: 0 4px 6px rgba(103, 58, 183, 0.2); transition: background 0.2s; }
    .btn-primary:active { background: #5e35b1; }
  `]
})
export class NewAppointmentComponent implements OnInit {
  branches: any[] = [];
  services: any[] = [];
  employees: any[] = [];

  // Form fields
  clientName = '';
  clientPhone = '';
  selectedBranchId = '';
  selectedServiceId = '';
  selectedEmployeeId: string | null = null;
  notes = '';

  // Date/Time separated for UI
  date = new Date().toISOString().slice(0, 10);
  time = new Date().toTimeString().slice(0, 5);

  isWalkIn = false;

  constructor(
    private auth: AuthService,
    private location: Location,
    private route: ActivatedRoute
  ) { }

  async ngOnInit() {
    // Check query params
    this.route.queryParams.subscribe(params => {
      this.isWalkIn = params['mode'] === 'walkin';
      if (this.isWalkIn) {
        // Set immediate time or specific logic
      }
    });

    // Load data in parallel
    const [bReq, sReq, eReq] = await Promise.all([
      this.auth.client.from('branches').select('id, name').order('name'),
      this.auth.client.from('services').select('id, name, price').order('name'),
      this.auth.client.from('employees').select('id, first_name, last_name, role').order('first_name')
    ]);

    this.branches = bReq.data || [];
    if (this.branches.length) this.selectedBranchId = this.branches[0].id;

    this.services = sReq.data || [];

    this.employees = eReq.data || [];
  }

  goBack() {
    this.location.back();
  }

  async save() {
    if (!this.clientName) return alert('Ingresa nombre del cliente');
    if (!this.selectedServiceId) return alert('Selecciona un servicio');
    if (!this.selectedBranchId) return alert('Selecciona una sucursal');

    // Combined date and time
    const startDateTime = new Date(`${this.date}T${this.time}:00`);

    try {
      const payload = {
        branch_id: this.selectedBranchId,
        client_name: this.clientName,
        client_phone: this.clientPhone || null, // Assuming column exists
        start_time: startDateTime.toISOString(),
        status: 'pending',
        service_id: this.selectedServiceId, // Assuming column exists
        employee_id: this.selectedEmployeeId, // Assuming column exists
        notes: this.notes || null, // Assuming column exists
        created_by: (await this.auth.client.auth.getUser()).data.user?.id
      };

      const { error } = await this.auth.client.from('appointments').insert(payload);

      if (error) throw error;

      alert(this.isWalkIn ? 'Visita registrada' : 'Cita creada exitosamente');
      this.goBack();

    } catch (e: any) {
      console.error(e);
      alert('Error al guardar: ' + e.message);
    }
  }
}
