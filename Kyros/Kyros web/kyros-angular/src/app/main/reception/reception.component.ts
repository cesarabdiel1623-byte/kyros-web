import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { interval, Subscription } from 'rxjs';
import { Router } from '@angular/router';

@Component({
    selector: 'app-reception',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './reception.component.html',
    styleUrl: './reception.component.css',
    providers: [DatePipe]
})
export class ReceptionComponent implements OnInit, OnDestroy {
    isLoading = true;

    branches: any[] = [];
    selectedBranchId: string | null = null;
    appointments: any[] = [];

    selectedDate: Date = new Date();
    weekDays: Date[] = [];

    private updateSubscription!: Subscription;
    private authSubscription!: Subscription;

    constructor(private authService: AuthService, private datePipe: DatePipe, private router: Router, private cdr: ChangeDetectorRef) { }

    ngOnInit() {
        this.generateWeek();

        // Check synchronously first
        const user = this.authService.currentUserValue;
        if (user) {
            this.loadBranches();
            if (!this.updateSubscription) {
                this.updateSubscription = interval(60000).subscribe(() => {
                    this.updateStatuses();
                    this.loadAppointments();
                });
            }
        }

        // Reactive auth check
        this.authSubscription = this.authService.currentUser$.subscribe((user: any) => {
            if (user) {
                // Determine if we need to load or if already loaded
                if (this.branches.length === 0) {
                    this.loadBranches();
                }

                if (!this.updateSubscription) {
                    this.updateSubscription = interval(60000).subscribe(() => {
                        this.updateStatuses();
                        this.loadAppointments();
                    });
                }
            } else {
                // Handle logout?
            }
            this.cdr.detectChanges();
        });
    }

    ngOnDestroy() {
        if (this.updateSubscription) {
            this.updateSubscription.unsubscribe();
        }
        if (this.authSubscription) {
            this.authSubscription.unsubscribe();
        }
    }

    generateWeek() {
        const today = new Date();
        const day = today.getDay();
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(today.setDate(diff));

        this.weekDays = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            this.weekDays.push(d);
        }
        this.selectedDate = new Date();
    }

    async updateStatuses() {
        try {
            await this.authService.client.rpc('auto_update_appointment_statuses');
        } catch (e) {
            console.error('Error auto-updating statuses', e);
        }
    }

    async loadBranches() {
        try {
            await this.updateStatuses(); // Initial update
            this.cdr.detectChanges(); // Update UI if needed

            const { data, error } = await this.authService.client
                .from('branches')
                .select('id, name')
                .order('name');

            if (error) throw error;

            this.branches = data || [];
            if (this.branches.length > 0) {
                this.selectedBranchId = this.branches[0].id;
                this.loadAppointments();
            } else {
                this.isLoading = false;
                this.cdr.detectChanges();
            }
        } catch (e) {
            console.error('Error loading branches', e);
            this.isLoading = false;
            this.cdr.detectChanges();
        }
    }

    async loadAppointments() {
        if (!this.selectedBranchId) return;

        // Filtro por fecha local
        const startOfDay = new Date(this.selectedDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(this.selectedDate);
        endOfDay.setHours(23, 59, 59, 999);

        this.isLoading = true; // Optional: show spinner on day change?
        this.cdr.detectChanges();

        try {
            const { data, error } = await this.authService.client
                .from('appointments')
                .select('*, employees(first_name, last_name), services(name)')
                .eq('branch_id', this.selectedBranchId)
                .gte('start_time', startOfDay.toISOString())
                .lt('start_time', endOfDay.toISOString())
                .order('start_time');

            if (error) throw error;

            this.appointments = (data || []).filter((apt: any) =>
                apt.status !== 'completed' && apt.status !== 'cancelled'
            );

        } catch (e) {
            console.error('Error loading appointments', e);
        } finally {
            this.isLoading = false;
            this.cdr.detectChanges(); // Ensure view updates!
        }
    }

    onSelectDay(date: Date) {
        this.selectedDate = date;
        this.loadAppointments();
    }

    onNewAppointment() {
        this.router.navigate(['/main/reception/new']);
    }

    onWalkIn() {
        this.router.navigate(['/main/reception/new'], { queryParams: { mode: 'walkin' } });
    }

    formatTime(isoString: string): string {
        return this.datePipe.transform(isoString, 'HH:mm') || '';
    }

    isSameDay(d1: Date, d2: Date): boolean {
        return d1.getDate() === d2.getDate() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getFullYear() === d2.getFullYear();
    }
}
