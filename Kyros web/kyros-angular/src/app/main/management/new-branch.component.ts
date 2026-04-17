import { Component, OnInit, AfterViewInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { ActivatedRoute } from '@angular/router';

// Declare Leaflet globally since we added it via CDN
declare const L: any;

@Component({
    selector: 'app-new-branch',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="page-container">
        <header class="header">
            <button class="back-btn" (click)="goBack()">
                <span class="material-icons">arrow_back</span>
            </button>
            <h2 class="title">{{ isEditing ? 'Editar Sucursal' : 'Nueva Sucursal' }}</h2>
        </header>

        <div class="content-wrapper">
            <!-- Stepper -->
            <div class="stepper">
                <div class="step" [class.active]="step === 1" [class.done]="step > 1" (click)="setStep(1)">
                    <div class="step-icon">
                        <span class="material-icons" *ngIf="step > 1">check</span>
                        <span class="material-icons" *ngIf="step <= 1">edit</span>
                    </div>
                    <span class="step-label">Información</span>
                </div>
                <div class="step-line"></div>

                <div class="step" [class.active]="step === 2" [class.done]="step > 2" (click)="setStep(2)">
                    <div class="step-icon">
                        <span class="material-icons" *ngIf="step > 2">check</span>
                        <span class="material-icons" *ngIf="step <= 2">location_on</span>
                    </div>
                    <span class="step-label">Ubicación</span>
                </div>
                <div class="step-line"></div>

                <div class="step" [class.active]="step === 3" [class.done]="step > 3" (click)="setStep(3)">
                    <div class="step-icon">
                        <span class="material-icons" *ngIf="step > 3">check</span>
                        <span class="material-icons" *ngIf="step <= 3">access_time</span>
                    </div>
                    <span class="step-label">Horarios</span>
                </div>
                <div class="step-line"></div>

                <div class="step" [class.active]="step === 4">
                    <div class="step-icon">
                        <span class="material-icons">vpn_key</span>
                    </div>
                    <span class="step-label">Acceso</span>
                </div>
            </div>

            <!-- Step 1: Information -->
            <div *ngIf="step === 1" class="step-content">
                <h3 class="step-title">Información</h3>

                <div class="form-group">
                    <div class="input-wrapper">
                        <span class="material-icons icon">store</span>
                        <input type="text" [(ngModel)]="name" placeholder="Nombre de la Sucursal" class="input no-border">
                    </div>
                </div>

                <div class="form-group">
                    <div class="input-wrapper">
                        <span class="material-icons icon">phone</span>
                        <input type="tel" [(ngModel)]="phone" placeholder="Teléfono" class="input no-border">
                    </div>
                </div>

                <button class="btn-primary" (click)="next()">Siguiente</button>
            </div>

            <!-- Step 2: Location -->
            <div [style.display]="step === 2 ? 'block' : 'none'" class="step-content">
                <h3 class="step-title">Ubicación</h3>

                <div class="form-group">
                    <label class="input-label">Dirección</label>
                    <div class="input-wrapper">
                        <span class="material-icons icon">place</span>
                        <input type="text" [(ngModel)]="address" placeholder="Ej. Calle 45, centro..." class="input no-border">
                        <span class="material-icons icon-right" (click)="getCurrentLocation()">my_location</span>
                    </div>
                </div>

                <p class="helper-text">Toca en el mapa para ajustar la ubicación:</p>

                <!-- Map Container -->
                <div id="map" class="map-container"></div>

                <div class="btn-row" style="margin-top: 16px;">
                    <button class="btn-secondary" (click)="prev()">Atrás</button>
                    <button class="btn-primary" (click)="next()">Siguiente</button>
                </div>
            </div>

            <!-- Step 3: Hours -->
            <div *ngIf="step === 3" class="step-content">
                <div class="step-header">
                    <h3 class="step-title" style="margin:0">Horarios</h3>
                    <button class="text-btn" (click)="copyMonday()">
                        <span class="material-icons" style="font-size:16px; margin-right:4px;">content_copy</span>
                        Copiar Lunes a todo
                    </button>
                </div>

                <div class="schedule-list">
                    <div *ngFor="let d of schedule" class="schedule-item">
                        <div class="day-col">
                            <span class="day-label">{{ d.day }}</span>
                            <div class="toggle" [class.on]="d.isOpen" (click)="d.isOpen = !d.isOpen">
                                <div class="knob"></div>
                            </div>
                        </div>

                        <div class="time-inputs" *ngIf="d.isOpen; else closedText">
                            <div class="time-box">
                                <input type="time" [(ngModel)]="d.open">
                            </div>
                            <span class="dash">-</span>
                            <div class="time-box">
                                <input type="time" [(ngModel)]="d.close">
                            </div>
                        </div>
                        <ng-template #closedText>
                            <span style="color:#999; font-style: italic; margin-left: 20px;">Cerrado</span>
                        </ng-template>
                    </div>
                </div>

                <div class="btn-row" style="margin-top: 24px;">
                    <button class="btn-secondary" (click)="prev()">Atrás</button>
                    <button class="btn-primary" (click)="next()">Siguiente</button>
                </div>
            </div>

            <!-- Step 4: Branch Access -->
            <div *ngIf="step === 4" class="step-content">
                <h3 class="step-title">Acceso de Sucursal</h3>
                <p class="helper-text" style="margin-bottom: 20px; color: #666;">Opcional: permite que un operador inicie sesión para ver solo esta sucursal.</p>

                <!-- Toggle -->
                <div class="form-group">
                    <div class="access-toggle-row" (click)="enableAccess = !enableAccess">
                        <div>
                            <span class="access-toggle-title">Habilitar inicio de sesión</span>
                            <p class="access-toggle-sub">El operador verá solo datos de esta sucursal</p>
                        </div>
                        <div class="toggle" [class.on]="enableAccess">
                            <div class="knob"></div>
                        </div>
                    </div>
                </div>

                <div *ngIf="enableAccess" class="access-fields">
                    <div class="form-group">
                        <div class="input-wrapper">
                            <span class="material-icons icon">email</span>
                            <input type="email" [(ngModel)]="branchEmail" placeholder="Correo de acceso" class="input no-border">
                        </div>
                    </div>
                    <div class="form-group">
                        <div class="input-wrapper">
                            <span class="material-icons icon">lock</span>
                            <input [type]="showBranchPassword ? 'text' : 'password'" [(ngModel)]="branchPassword" placeholder="Contraseña (mín. 6 caracteres)" class="input no-border">
                            <span class="material-icons icon-right" style="cursor:pointer;" (click)="showBranchPassword = !showBranchPassword">{{ showBranchPassword ? 'visibility_off' : 'visibility' }}</span>
                        </div>
                    </div>
                    <div *ngIf="isEditing" class="helper-text" style="color:#888; font-size:12px; margin-top:-8px; margin-bottom:12px;">
                        <span class="material-icons" style="font-size:14px; vertical-align:middle; margin-right:4px;">info</span>
                        Deja la contraseña vacía para no cambiarla.
                    </div>
                </div>

                <div class="btn-row" style="margin-top: 24px;">
                    <button class="btn-secondary" (click)="prev()">Atrás</button>
                    <button class="btn-primary" [disabled]="isSaving" (click)="save()">
                        <span *ngIf="isSaving" class="saving-spinner"></span>
                        <span *ngIf="!isSaving">{{ isEditing ? 'Actualizar' : 'Guardar' }}</span>
                    </button>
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

    .content-wrapper { display: flex; flex: 1; height: calc(100vh - 64px); }

    /* Stepper */
    .stepper {
      width: 90px;
      padding: 24px 0;
      background: white;
      display: flex;
      flex-direction: column;
      align-items: center;
      border-right: 1px solid #f0f0f0;
    }
    .step {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
      opacity: 0.4;
      transition: opacity 0.2s;
    }
    .step.active, .step.done { opacity: 1; }
    .step-icon {
      width: 36px; height: 36px;
      border-radius: 12px;
      background: #e0e0e0;
      color: #757575;
      display: flex; align-items: center; justify-content: center;
      margin-bottom: 6px;
      transition: all 0.2s;
    }
    .step-icon .material-icons { font-size: 20px; }
    .step.active .step-icon {
      background: linear-gradient(135deg, #1976D2, #42a5f5);
      color: white;
    }
    .step.done .step-icon {
      background: #4CAF50;
      color: white;
    }
    .step-label {
      font-size: 10px;
      color: #888;
      text-align: center;
      font-weight: 600;
    }
    .step.active .step-label { color: #1976D2; }
    .step.done .step-label { color: #4CAF50; }
    .step-line {
      width: 2px;
      height: 24px;
      background: #e8e8e8;
      margin: 6px 0;
    }

    /* Step Content */
    .step-content {
      flex: 1;
      padding: 28px 32px;
      max-width: 650px;
      overflow-y: auto;
      height: 100%;
      box-sizing: border-box;
    }
    .step-title {
      font-size: 17px;
      font-weight: 800;
      color: #1976D2;
      margin-bottom: 20px;
    }

    .step-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
    }
    .text-btn {
      background: none;
      border: none;
      color: #888;
      font-size: 13px;
      cursor: pointer;
      display: flex;
      align-items: center;
      font-weight: 500;
      transition: color 0.15s;
    }
    .text-btn:hover { color: #1976D2; }

    /* Form */
    .form-group { margin-bottom: 16px; }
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
    .icon-right { color: #1976D2; margin-left: 12px; cursor: pointer; font-size: 22px; }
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
    .input-label {
      display: block;
      margin-bottom: 8px;
      font-weight: 600;
      color: #555;
      font-size: 13px;
    }
    .helper-text { color: #999; margin-bottom: 12px; font-size: 13px; }

    /* Map */
    .map-container {
      width: 100%;
      height: 300px;
      background: #e8e8e8;
      border-radius: 16px;
      margin-bottom: 20px;
      z-index: 1;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }

    /* Schedule */
    .schedule-list { display: flex; flex-direction: column; gap: 8px; }
    .schedule-item {
      background: white;
      border: 1px solid #f0f0f0;
      border-radius: 14px;
      padding: 14px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 1px 4px rgba(0,0,0,0.03);
    }
    .day-col { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 60px; }
    .day-label { font-weight: 700; font-size: 14px; color: #333; }

    .toggle {
      width: 44px;
      height: 24px;
      background: #ddd;
      border-radius: 12px;
      position: relative;
      cursor: pointer;
      transition: background 0.2s;
    }
    .toggle.on { background: #1976D2; }
    .knob {
      width: 20px; height: 20px;
      background: white;
      border-radius: 50%;
      position: absolute;
      top: 2px; left: 2px;
      transition: transform 0.2s;
      box-shadow: 0 1px 4px rgba(0,0,0,0.15);
    }
    .toggle.on .knob { transform: translateX(20px); }

    .time-inputs { display: flex; align-items: center; gap: 8px; flex: 1; justify-content: flex-end; }
    .time-box {
      background: #e3f2fd;
      border-radius: 10px;
      padding: 8px 12px;
      border: 1px solid transparent;
    }
    .time-box input {
      background: transparent;
      border: none;
      font-size: 13px;
      color: #1565c0;
      font-weight: 700;
      width: 70px;
      text-align: center;
      outline: none;
      font-family: inherit;
      -webkit-appearance: none;
    }
    .dash { color: #ccc; font-weight: bold; }

    /* Buttons */
    .btn-row { display: flex; gap: 12px; }
    .btn-primary {
      flex: 1;
      padding: 14px;
      background: linear-gradient(135deg, #1976D2, #42a5f5);
      color: white;
      border: none;
      border-radius: 14px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
      box-shadow: 0 4px 15px rgba(25, 118, 210, 0.3);
    }
    .btn-primary:hover {
      box-shadow: 0 6px 20px rgba(25, 118, 210, 0.5);
      transform: translateY(-1px);
    }
    .btn-secondary {
      width: auto;
      min-width: 100px;
      padding: 14px 24px;
      background: white;
      color: #555;
      border: 1px solid #e0e0e0;
      border-radius: 14px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn-secondary:hover { background: #f5f5f5; }

    /* --- DARK MODE OVERRIDES --- */
    :host-context(.dark-mode) .page-container { background: #151514 !important; }
    :host-context(.dark-mode) .header { background: #151514 !important; border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .back-btn { 
        background: #1e1e1c !important; 
        border-color: #2a2a28 !important; 
        color: #f0f0ee !important; 
    }
    :host-context(.dark-mode) .title { color: #f0f0ee !important; }
    
    :host-context(.dark-mode) .stepper { 
        background: #151514 !important; 
        border-color: #2a2a28 !important; 
    }
    :host-context(.dark-mode) .step-icon { background: #2a2a28 !important; color: #666664 !important; }
    :host-context(.dark-mode) .step.active .step-icon { 
        background: linear-gradient(135deg, #1976D2, #42a5f5) !important; 
        color: white !important; 
    }
    :host-context(.dark-mode) .step.done .step-icon { background: #4CAF50 !important; color: white !important; }
    :host-context(.dark-mode) .step-line { background: #2a2a28 !important; }
    :host-context(.dark-mode) .step-label { color: #666664 !important; }
    :host-context(.dark-mode) .step.active .step-label { color: #42a5f5 !important; }
    :host-context(.dark-mode) .step.done .step-label { color: #4CAF50 !important; }
    
    :host-context(.dark-mode) .step-content { background: #151514 !important; }
    :host-context(.dark-mode) .step-title { color: #42a5f5 !important; }
    
    :host-context(.dark-mode) .input-wrapper { 
        background: #1e1e1c !important; 
        border-color: #2a2a28 !important; 
        box-shadow: 0 1px 4px rgba(0,0,0,0.2) !important;
    }
    :host-context(.dark-mode) .input { color: #f0f0ee !important; }
    :host-context(.dark-mode) .input-label { color: #f0f0ee !important; }
    :host-context(.dark-mode) .helper-text { color: #888886 !important; }
    
    :host-context(.dark-mode) .schedule-item { 
        background: #1e1e1c !important; 
        border-color: #2a2a28 !important; 
        box-shadow: 0 1px 4px rgba(0,0,0,0.2) !important;
    }
    :host-context(.dark-mode) .day-label { color: #f0f0ee !important; }
    :host-context(.dark-mode) .time-box { 
        background: #252523 !important; 
        border: 1px solid #2a2a28 !important;
        border-radius: 10px !important;
    }
    :host-context(.dark-mode) .time-box input { 
        color: #42a5f5 !important; 
        border: none !important;
        outline: none !important;
        background: transparent !important;
    }
    :host-context(.dark-mode) input[type="time"]::-webkit-calendar-picker-indicator {
        filter: invert(0.5) sepia(1) saturate(5) hue-rotate(175deg) !important;
        opacity: 0.5 !important;
    }
    :host-context(.dark-mode) .dash { color: #444442 !important; }
    :host-context(.dark-mode) .toggle { background: #2a2a28 !important; }
    :host-context(.dark-mode) .toggle.on { background: #1976D2 !important; }
    
    :host-context(.dark-mode) .btn-secondary { 
        background: #1e1e1c !important; 
        border-color: #2a2a28 !important; 
        color: #f0f0ee !important; 
    }
    :host-context(.dark-mode) .btn-secondary:hover { background: #222220 !important; }
    :host-context(.dark-mode) .text-btn { color: #888886 !important; }
    :host-context(.dark-mode) .text-btn:hover { color: #42a5f5 !important; }

    /* --- Step 4: Access --- */
    .access-toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #f5f6fa;
        border: 1px solid #e8e8e8;
        border-radius: 14px;
        padding: 16px 20px;
        cursor: pointer;
        transition: background 0.15s;
    }
    .access-toggle-row:hover { background: #eef0f5; }
    .access-toggle-title { font-size: 15px; font-weight: 700; color: #222; display: block; }
    .access-toggle-sub { font-size: 12px; color: #888; margin: 2px 0 0 0; }
    .access-fields { margin-top: 16px; animation: fadeIn 0.2s ease; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
    .saving-spinner {
        display: inline-block;
        width: 18px; height: 18px;
        border: 2px solid rgba(255,255,255,0.4);
        border-top-color: white;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
        vertical-align: middle;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    :host-context(.dark-mode) .access-toggle-row { background: #1e1e1c !important; border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .access-toggle-row:hover { background: #222220 !important; }
    :host-context(.dark-mode) .access-toggle-title { color: #f0f0ee !important; }
    `]
})
export class NewBranchComponent implements OnInit, AfterViewInit {
    step = 1;
    isEditing = false;
    branchId: string | null = null;
    isSaving = false;

    // Data
    name = '';
    phone = '';
    address = '';
    latitude: number = 20.9676; // Default Merida
    longitude: number = -89.5926;

    // Branch Access
    enableAccess = false;
    branchEmail = '';
    branchPassword = '';
    showBranchPassword = false;

    // Scheduler Data
    schedule = [
        { day: 'Lun', isOpen: true, open: '09:00', close: '20:00' },
        { day: 'Mar', isOpen: true, open: '09:00', close: '20:00' },
        { day: 'Mié', isOpen: true, open: '09:00', close: '20:00' },
        { day: 'Jue', isOpen: true, open: '09:00', close: '20:00' },
        { day: 'Vie', isOpen: true, open: '09:00', close: '20:00' },
        { day: 'Sáb', isOpen: true, open: '09:00', close: '18:00' },
        { day: 'Dom', isOpen: false, open: '10:00', close: '14:00' }
    ];

    private map: any;
    private marker: any;
    private mapInitialized = false;

    constructor(
        private auth: AuthService,
        private location: Location,
        private route: ActivatedRoute,
        private ngZone: NgZone,
        private cdr: ChangeDetectorRef
    ) { }

    async ngOnInit() {
        // Check for edit mode
        const id = this.route.snapshot.paramMap.get('id');
        if (id) {
            this.isEditing = true;
            this.branchId = id;
            await this.loadBranchData(id);
        }
    }

    ngAfterViewInit() {
        // We delay init until step 2 or check if step 2 is active?
        // Actually, the div #map needs to exist. It exists in DOM but hidden via [style.display].
        // To be safe, we init when stepping to 2, or try init now if possible.
        // Leaflet needs visible container usually. We'll init in setStep(2).
    }

    async loadBranchData(id: string) {
        try {
            const { data, error } = await this.auth.client.from('branches').select('*').eq('id', id).single();
            this.ngZone.run(() => {
                if (error) throw error;
                if (data) {
                    this.name = data.name;
                    this.phone = data.phone || '';
                    this.address = data.address || '';
                    if (data.latitude) this.latitude = data.latitude;
                    if (data.longitude) this.longitude = data.longitude;

                    // Load branch access if it exists
                    if (data.branch_email) {
                        this.enableAccess = true;
                        this.branchEmail = data.branch_email;
                    }

                    // Load Schedule if exists (assuming JSON format matches)
                    if (data.schedule && Array.isArray(data.schedule)) {
                        // Merging loaded schedule with local structure to preserve UI state
                        // This assumes data.schedule stores objects with day index/name
                        // Since specific format isn't strictly defined, we'll try to map by index if simple array or name match
                        this.schedule = this.schedule.map((dayItem, index) => {
                            const loadedDay = data.schedule.find((d: any) => d.day === dayItem.day || d.day === index);
                            if (loadedDay) {
                                return {
                                    ...dayItem,
                                    isOpen: loadedDay.active || loadedDay.isOpen,
                                    open: loadedDay.open,
                                    close: loadedDay.close
                                };
                            }
                            return dayItem;
                        });
                    }
                    this.cdr.detectChanges(); // Ensure view updates after data load
                }
            });
        } catch (e) {
            console.error('Error loading branch:', e);
            this.ngZone.run(() => alert('Error cargando datos de sucursal'));
        }
    }

    goBack() {
        this.location.back();
    }

    setStep(s: number) {
        if (s === 2 && !this.mapInitialized) {
            // Give angular a tick to show the div
            setTimeout(() => this.initMap(), 100);
        }
        if (s === 1 || this.isStepComplete(s - 1)) { // Allow navigating back or to next valid
            this.step = s;
            if (s === 2 && !this.mapInitialized) setTimeout(() => this.initMap(), 100);
        }
    }

    isStepComplete(stepIndex: number): boolean {
        // Simple logic for navigation
        if (stepIndex === 1) return !!this.name;
        if (stepIndex === 2) return !!this.address;
        return true;
    }

    next() {
        if (this.step === 1) {
            if (!this.name) return alert('Ingresa el nombre');
            this.step = 2;
            if (!this.mapInitialized) setTimeout(() => this.initMap(), 100);
        } else if (this.step === 2) {
            if (!this.address) return alert('Ingresa la dirección');
            this.step = 3;
        } else if (this.step === 3) {
            this.step = 4;
        }
    }

    prev() {
        if (this.step > 1) this.step--;
    }

    initMap() {
        if (this.mapInitialized) {
            this.map.invalidateSize(); // Fix gray tiles unique to hidden divs
            return;
        }

        try {
            if (!document.getElementById('map')) return;

            this.map = L.map('map').setView([this.latitude, this.longitude], 13);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(this.map);

            this.marker = L.marker([this.latitude, this.longitude], { draggable: true }).addTo(this.map);

            this.map.on('click', (e: any) => {
                this.ngZone.run(() => { // Ensure updates from external map events are within Angular's zone
                    this.updateLocation(e.latlng.lat, e.latlng.lng);
                });
            });

            this.marker.on('dragend', (e: any) => {
                this.ngZone.run(() => { // Ensure updates from external map events are within Angular's zone
                    const pos = e.target.getLatLng();
                    this.updateLocation(pos.lat, pos.lng);
                });
            });

            this.mapInitialized = true;
        } catch (e) {
            console.error('Error initializing map', e);
        }
    }

    updateLocation(lat: number, lng: number) {
        this.latitude = lat;
        this.longitude = lng;
        this.marker.setLatLng([lat, lng]);
        // Optional: Reverse Geocode here if we had an API key
        console.log('Location updated:', lat, lng);
    }

    getCurrentLocation() {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition((position) => {
                this.ngZone.run(() => { // Ensure updates from external geolocation API are within Angular's zone
                    const lat = position.coords.latitude;
                    const lng = position.coords.longitude;
                    this.updateLocation(lat, lng);
                    if (this.map) this.map.setView([lat, lng], 15);
                });
            }, (err) => {
                console.error(err);
                this.ngZone.run(() => alert('No se pudo obtener la ubicación. Verify permissions.'));
            });
        } else {
            this.ngZone.run(() => alert('Geolocalización no soportada en este navegador.'));
        }
    }

    copyMonday() {
        const mon = this.schedule[0];
        if (!mon.isOpen) return;

        this.schedule.forEach((d, i) => {
            if (i > 0) { // Skip monday itself
                d.isOpen = true;
                d.open = mon.open;
                d.close = mon.close;
            }
        });
    }

    async save() {
        if (this.isSaving) return;

        // Validate branch access fields if enabled
        if (this.enableAccess) {
            if (!this.branchEmail) return this.ngZone.run(() => alert('Ingresa el correo de acceso de la sucursal'));
            if (!this.isEditing && !this.branchPassword) return this.ngZone.run(() => alert('Ingresa la contraseña de acceso'));
            if (this.branchPassword && this.branchPassword.length < 6) return this.ngZone.run(() => alert('La contraseña debe tener mínimo 6 caracteres'));
        }

        this.isSaving = true;
        try {
            // Prepare schedule formatted as Mobile App expects
            const scheduleForDb = this.schedule.map((item, index) => ({
                day: index,
                active: item.isOpen,
                open: item.open,
                close: item.close
            }));

            const payload: any = {
                name: this.name,
                address: this.address,
                phone: this.phone || null,
                latitude: this.latitude,
                longitude: this.longitude,
                schedule: scheduleForDb
            };

            if (!this.enableAccess) {
                payload.branch_email = null; // Clear email if access is disabled
            }

            let savedBranchId = this.branchId;
            let error;

            if (this.isEditing && this.branchId) {
                const res = await this.auth.client.from('branches').update(payload).eq('id', this.branchId);
                error = res.error;
            } else {
                const res = await this.auth.client.from('branches').insert(payload).select('id').single();
                error = res.error;
                if (res.data) savedBranchId = res.data.id;
            }

            if (error) throw error;

            // If access is enabled AND we have credentials, call Edge Function
            if (this.enableAccess && this.branchEmail && savedBranchId) {
                const user = this.auth.currentUserValue;
                if (!user) throw new Error('No authenticated user found');

                // Only call Edge Function if password is provided (new user) or updating
                if (this.branchPassword || !this.isEditing) {
                    const { data: fnData, error: fnError } = await this.auth.client.functions.invoke('create-branch-user', {
                        body: {
                            email: this.branchEmail,
                            password: this.branchPassword,
                            branch_id: savedBranchId,
                            owner_id: user.id
                        }
                    });

                    if (fnError) throw fnError;
                    if (fnData?.error) throw new Error(fnData.error);
                }
            }

            this.ngZone.run(() => {
                alert(this.isEditing ? 'Sucursal actualizada exitosamente' : 'Sucursal creada exitosamente');
                this.goBack();
            });

        } catch (e: any) {
            this.ngZone.run(() => alert('Error: ' + e.message));
        } finally {
            this.ngZone.run(() => { this.isSaving = false; });
        }
    }
}
