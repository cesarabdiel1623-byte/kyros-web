import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { Subscription } from 'rxjs';

@Component({
    selector: 'app-calendar',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './calendar.component.html',
    styleUrl: './calendar.component.css',
    providers: [DatePipe]
})
export class CalendarComponent implements OnInit, OnDestroy {
    isLoading = true;

    // Data
    branches: any[] = [];
    selectedBranchId: string | null = null;
    appointments: any[] = [];

    // Date State
    focusedDate: Date = new Date();
    selectedDate: Date = new Date();

    // View State
    viewMode: 'week' | 'month' = 'week';
    currentMonthDate: Date = new Date();

    weekDays: Date[] = [];
    monthDays: Date[] = [];

    private authSub: Subscription | undefined;

    constructor(private authService: AuthService, private datePipe: DatePipe, private cdr: ChangeDetectorRef) { }

    ngOnInit() {
        this.generateWeek();
        this.generateMonth();

        // Check synchronously first
        const user = this.authService.currentUserValue;
        if (user) {
            this.loadBranches();
        }

        this.authSub = this.authService.currentUser$.subscribe((u: any) => {
            if (u && this.branches.length === 0) {
                this.loadBranches();
            }
            // Ensure any update here triggers check
            this.cdr.detectChanges();
        });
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

            this.branches = data || [];
            if (this.branches.length > 0) {
                this.selectedBranchId = this.branches[0].id;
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

            const { data, error } = await this.authService.client
                .from('appointments')
                .select('*, employees(first_name, last_name), services(name)')
                .eq('branch_id', this.selectedBranchId)
                .gte('start_time', startOfDay.toISOString())
                .lt('start_time', endOfDay.toISOString())
                .neq('status', 'completed')
                .neq('status', 'cancelled')
                .order('start_time', { ascending: true });

            if (error) throw error;

            this.appointments = data || [];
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

    formatTime(isoString: string): string {
        const date = new Date(isoString);
        return this.datePipe.transform(date, 'HH:mm') || '';
    }

    isSameDay(d1: Date, d2: Date): boolean {
        return d1.getDate() === d2.getDate() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getFullYear() === d2.getFullYear();
    }
}
