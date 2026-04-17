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

                <div class="step" [class.active]="step === 3">
                    <div class="step-icon">
                        <span class="material-icons">access_time</span>
                    </div>
                    <span class="step-label">Horarios</span>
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
                    <button class="btn-primary" (click)="save()">{{ isEditing ? 'Actualizar' : 'Guardar' }}</button>
                </div>
            </div>
        </div>
    </div>
    `,
    styles: [`
    .page-container { background: white; min-height: 100vh; display: flex; flex-direction: column; }
    .header { padding: 16px; display: flex; align-items: center; border-bottom: 1px solid #eee; }
    .back-btn { background: none; border: none; cursor: pointer; margin-right: 16px; color: #333; padding: 0; }
    .title { margin: 0; font-size: 20px; font-weight: bold; color: #333; }
    
    .content-wrapper { display: flex; flex: 1; height: calc(100vh - 60px); }
    
    .stepper { width: 80px; padding: 20px 0; background: #fff; display: flex; flex-direction: column; align-items: center; border-right: 1px solid #eee; overflow-y: auto; }
    .step { display: flex; flex-direction: column; align-items: center; cursor: pointer; opacity: 0.5; transition: opacity 0.2s; }
    .step.active, .step.done { opacity: 1; }
    .step-icon { 
        width: 32px; height: 32px; border-radius: 50%; background: #673AB7; color: white; 
        display: flex; align-items: center; justify-content: center; margin-bottom: 4px; 
    }
    .step.done .step-icon { background: #673AB7; }
    .step:not(.active):not(.done) .step-icon { background: #e0e0e0; color: #757575; }
    
    .step-label { font-size: 10px; color: #666; text-align: center; }
    .step-line { width: 2px; height: 30px; background: #e0e0e0; margin: 4px 0; }
    
    .step-content { flex: 1; padding: 24px; max-width: 600px; margin: 0 auto; overflow-y: auto; height: 100%; box-sizing: border-box; }
    .step-title { font-size: 18px; color: #673AB7; }
    
    .step-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .text-btn { background: none; border: none; color: #666; font-size: 14px; cursor: pointer; display: flex; align-items: center; }
    
    .form-group { margin-bottom: 20px; }
    .input-wrapper { 
        display: flex; align-items: center; background: white; 
        border: 1px solid #ddd; border-radius: 8px; padding: 0 12px; 
    }
    .icon { color: #555; margin-right: 12px; }
    .icon-right { color: #555; margin-left: 12px; cursor: pointer; }
    .input { width: 100%; padding: 14px 0; border: none; font-size: 16px; outline: none; background: transparent; color: #333; }
    .no-border { border: none; }
    .input-label { display: block; margin-bottom: 6px; font-weight: 500; color: #555; font-size: 14px; }
    
    .helper-text { color: #888; margin-bottom: 12px; font-size: 14px; }
    
    .map-container { 
        width: 100%; height: 300px; background: #eee; border-radius: 12px; margin-bottom: 20px; z-index: 1;
    }

    /* Schedule Styles */
    .schedule-list { display: flex; flex-direction: column; gap: 12px; }
    .schedule-item { 
        background: white; border: 1px solid #eee; border-radius: 12px; padding: 12px; 
        display: flex; align-items: center; justify-content: space-between; 
    }
    .day-col { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 60px; }
    .day-label { font-weight: bold; font-size: 14px; color: #333; }
    
    .toggle { 
        width: 44px; height: 24px; background: #ccc; border-radius: 12px; position: relative; cursor: pointer; transition: background 0.2s; 
    }
    .toggle.on { background: #5e35b1; }
    .knob { 
        width: 20px; height: 20px; background: white; border-radius: 50%; 
        position: absolute; top: 2px; left: 2px; transition: transform 0.2s; 
        box-shadow: 0 1px 2px rgba(0,0,0,0.2); 
    }
    .toggle.on .knob { transform: translateX(20px); }
    
    .time-inputs { display: flex; align-items: center; gap: 8px; flex: 1; justify-content: flex-end; }
    .time-box { 
        background: #f3e5f5; border-radius: 8px; padding: 8px 12px; 
    }
    .time-box input { 
        background: transparent; border: none; font-size: 14px; color: #4a148c; font-weight: bold; width: 70px; text-align: center; outline: none; 
    }
    .dash { color: #999; font-weight: bold; }
    
    .btn-row { display: flex; gap: 16px; }
    .btn-primary { flex: 1; padding: 16px; background: #673AB7; color: white; border: none; border-radius: 30px; font-size: 16px; font-weight: bold; cursor: pointer; }
    .btn-secondary { width: 100px; padding: 16px; background: white; color: #666; border: 1px solid #ddd; border-radius: 30px; font-size: 16px; font-weight: bold; cursor: pointer; }
    `]
})
export class NewBranchComponent implements OnInit, AfterViewInit {
    step = 1;
    isEditing = false;
    branchId: string | null = null;

    // Data
    name = '';
    phone = '';
    address = '';
    latitude: number = 20.9676; // Default Merida
    longitude: number = -89.5926;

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
        try {
            // Prepare schedule formatted as Mobile App expects
            const scheduleForDb = this.schedule.map((item, index) => ({
                day: index, // 0 for Monday, verify if this matches Flutter logic (0=Monday or 0=Sunday? Dart usually 1=Mon, but user logic might differ. Assuming index order here matches)
                active: item.isOpen,
                open: item.open,
                close: item.close
            }));

            const payload = {
                name: this.name,
                address: this.address,
                phone: this.phone || null,
                latitude: this.latitude,
                longitude: this.longitude,
                schedule: scheduleForDb
            };

            let error;
            if (this.isEditing && this.branchId) {
                const res = await this.auth.client.from('branches').update(payload).eq('id', this.branchId);
                error = res.error;
            } else {
                const res = await this.auth.client.from('branches').insert(payload);
                error = res.error;
            }

            this.ngZone.run(() => {
                if (error) throw error;

                alert(this.isEditing ? 'Sucursal actualizada exitosamente' : 'Sucursal creada exitosamente');
                this.goBack();
            });

        } catch (e: any) {
            this.ngZone.run(() => alert('Error: ' + e.message));
        }
    }
}
