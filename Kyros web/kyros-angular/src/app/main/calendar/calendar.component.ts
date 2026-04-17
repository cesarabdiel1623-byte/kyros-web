import { Component, OnInit, OnDestroy, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppointmentDetailsModalComponent } from '../shared/appointment-details-modal/appointment-details-modal.component';

@Component({
    selector: 'app-calendar',
    standalone: true,
    imports: [CommonModule, FormsModule, AppointmentDetailsModalComponent],
    templateUrl: './calendar.component.html',
    styleUrl: './calendar.component.css',
    providers: [DatePipe]
})
export class CalendarComponent implements OnInit, OnDestroy {
    isLoading = true;
    isBranchUser = false;

    // Data
    branches: any[] = [];
    selectedBranchId: string | null = null;
    appointments: any[] = [];
    showBranchDropdown = false;

    // Date State
    focusedDate: Date = new Date();
    selectedDate: Date = new Date();

    // View State
    viewMode: 'week' | 'month' = 'month';
    currentMonthDate: Date = new Date();

    weekDays: Date[] = [];
    monthDays: Date[] = [];
    
    // Modal State
    selectedAppointment: any = null;
    showDetailsModal = false;

    private authSub: Subscription | undefined;

    constructor(private authService: AuthService, private datePipe: DatePipe, private cdr: ChangeDetectorRef, private route: ActivatedRoute, private router: Router) { }

    ngOnInit() {
        this.generateWeek();
        this.generateMonth();

        // Detect branch user and force their branch
        this.isBranchUser = localStorage.getItem('userRole') === 'sucursal';

        // Check for Stripe payment return
        this.route.queryParams.subscribe(params => {
            if (params['payment'] === 'success') {
                this.confirmPayment();
                this.router.navigate(['/main/calendar'], { replaceUrl: true });
            }
        });

        if (this.isBranchUser) {
            // Branch user: force their branch and load directly
            const branchId = localStorage.getItem('branchId');
            if (branchId) {
                this.selectedBranchId = branchId;
                this.loadAppointments();
            } else {
                this.isLoading = false;
            }
            return;
        }

        // Owner flow: load all branches
        const user = this.authService.currentUserValue;
        if (user) {
            this.loadBranches();
        }

        this.authSub = this.authService.currentUser$.subscribe((u: any) => {
            if (u && this.branches.length === 0) {
                this.loadBranches();
            }
            this.cdr.detectChanges();
        });
    }

    async confirmPayment() {
        try {
            const user = this.authService.currentUserValue;
            if (!user) {
                console.warn('confirmPayment: No user found');
                return;
            }

            // Get the pending plan from localStorage (set before redirect to Stripe)
            const pendingPlanId = localStorage.getItem('pending_plan_id');
            if (!pendingPlanId) {
                console.warn('confirmPayment: No pending_plan_id in localStorage');
                return;
            }

            // Calculate period end (1 month from now)
            const periodEnd = new Date();
            periodEnd.setMonth(periodEnd.getMonth() + 1);

            // Update subscription directly in the database
            const { error } = await this.authService.client
                .from('subscriptions')
                .upsert({
                    user_id: user.id,
                    plan_id: parseInt(pendingPlanId),
                    status: 'active',
                    current_period_end: periodEnd.toISOString(),
                    updated_at: new Date().toISOString()
                }, { onConflict: 'user_id' });

            if (error) {
                console.error('confirmPayment error:', error);
            } else {
                console.log('✅ Subscription updated successfully');
            }

            localStorage.removeItem('pending_plan_id');
        } catch (e) {
            console.error('Error confirming payment:', e);
        }
    }

    ngOnDestroy() {
        if (this.authSub) this.authSub.unsubscribe();
    }

    generateWeek() {
        const curr = new Date(this.focusedDate);
        const day = curr.getDay();
        const diff = curr.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(curr.setDate(diff));
        this.weekDays = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            this.weekDays.push(d);
        }
    }

    generateMonth() {
        const year = this.currentMonthDate.getFullYear();
        const month = this.currentMonthDate.getMonth();
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);

        const daysInMonth = lastDay.getDate();
        const startingDayOfWeek = firstDay.getDay();

        let adjustedStartDay = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1;

        this.monthDays = [];

        const prevMonthLastDay = new Date(year, month, 0).getDate();
        for (let i = 0; i < adjustedStartDay; i++) {
            const d = new Date(year, month - 1, prevMonthLastDay - adjustedStartDay + 1 + i);
            this.monthDays.push(d);
        }

        for (let i = 1; i <= daysInMonth; i++) {
            this.monthDays.push(new Date(year, month, i));
        }

        const remainingCells = 42 - this.monthDays.length;
        for (let i = 1; i <= remainingCells; i++) {
            this.monthDays.push(new Date(year, month + 1, i));
        }
    }

    toggleView(mode: 'week' | 'month') {
        this.viewMode = mode;
        if (mode === 'month') {
            this.currentMonthDate = new Date(this.selectedDate);
            this.generateMonth();
        }
    }

    prevPeriod() {
        if (this.viewMode === 'week') {
            this.focusedDate.setDate(this.focusedDate.getDate() - 7);
            this.generateWeek();
        } else {
            this.currentMonthDate.setMonth(this.currentMonthDate.getMonth() - 1);
            this.generateMonth();
        }
    }

    nextPeriod() {
        if (this.viewMode === 'week') {
            this.focusedDate.setDate(this.focusedDate.getDate() + 7);
            this.generateWeek();
        } else {
            this.currentMonthDate.setMonth(this.currentMonthDate.getMonth() + 1);
            this.generateMonth();
        }
    }

    async loadBranches() {
        try {
            this.isLoading = true;
            this.cdr.detectChanges(); // Update view to show loading if needed

            const { data, error } = await this.authService.client
                .from('branches')
                .select('id, name')
                .order('name');

            if (error) throw error;

            if (data && data.length > 0) {
                this.branches = [{ id: 'all', name: 'Todas las sucursales' }, ...data];
            } else {
                this.branches = [];
            }
            
            if (this.branches.length > 0) {
                this.selectedBranchId = 'all';
                this.loadAppointments();
            } else {
                this.isLoading = false;
                this.cdr.detectChanges();
            }
        } catch (e) {
            console.error('Error loading branches:', e);
            this.isLoading = false;
            this.cdr.detectChanges();
        }
    }

    async loadAppointments() {
        if (!this.selectedBranchId) return;

        this.isLoading = true;
        this.cdr.detectChanges();

        try {
            const startOfDay = new Date(this.selectedDate);
            startOfDay.setHours(0, 0, 0, 0);

            const endOfDay = new Date(this.selectedDate);
            endOfDay.setHours(23, 59, 59, 999);

            let query = this.authService.client
                .from('appointments')
                .select('*, employees(first_name, last_name), services(*), branches(name)')
                .gte('start_time', startOfDay.toISOString())
                .lt('start_time', endOfDay.toISOString())
                .order('start_time', { ascending: true });

            if (this.selectedBranchId !== 'all') {
                query = query.eq('branch_id', this.selectedBranchId);
            }

            const { data, error } = await query;

            if (error) throw error;

            const appointments = data || [];
            const now = new Date();

            // Auto-cancel expired appointments (instant visual + background DB update)
            // Matches mobile behavior and the hourly cron job
            const toCancel: string[] = [];
            for (const apt of appointments) {
                if (apt.status === 'pending' || apt.status === 'confirmed') {
                    const endTime = apt.end_time ? new Date(apt.end_time) : null;
                    if (endTime && endTime < now) {
                        apt.status = 'cancelled'; // immediate UI update
                        toCancel.push(apt.id);
                    }
                }
            }

            // Persist cancellations to DB in background (non-blocking)
            if (toCancel.length > 0) {
                (async () => {
                    try {
                        await this.authService.client
                            .from('appointments')
                            .update({ status: 'cancelled' })
                            .in('id', toCancel);
                        console.log(`[Calendar] Auto-cancelled ${toCancel.length} expired appointments`);
                    } catch (e) {
                        console.error('[Calendar] Auto-cancel error:', e);
                    }
                })();
            }

            this.appointments = appointments;
        } catch (e) {
            console.error('Error loading appointments:', e);
        } finally {
            this.isLoading = false;
            this.cdr.detectChanges(); // Critical: Force update after async op
        }
    }

    onSelectDay(date: Date) {
        this.selectedDate = date;
        this.loadAppointments();
    }

    onBranchChange(event: any) {
        this.loadAppointments();
    }

    selectBranch(branch: any) {
        this.selectedBranchId = branch.id;
        this.showBranchDropdown = false;
        this.loadAppointments();
    }

    getSelectedBranchName(): string {
        const branch = this.branches.find(b => b.id === this.selectedBranchId);
        return branch ? branch.name : 'Todas las sucursales';
    }

    formatTime(isoString: string): string {
        const date = new Date(isoString);
        return this.datePipe.transform(date, 'HH:mm') || '';
    }

    isSameDay(d1: Date, d2: Date): boolean {
        return d1.getDate() === d2.getDate() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getFullYear() === d2.getFullYear();
    }

    // Appointment Details & Cancel Logic
    openAppointmentDetails(apt: any) {
        this.selectedAppointment = apt;
        this.showDetailsModal = true;
    }

    onModalClose() {
        this.showDetailsModal = false;
        this.selectedAppointment = null;
    }

    onStatusChanged() {
        this.loadAppointments();
    }
}
