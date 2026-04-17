import { Component, OnInit, ViewChild, ElementRef, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { Chart, registerables } from 'chart.js';
import { Subscription, combineLatest, filter, take } from 'rxjs';

Chart.register(...registerables);

interface KPI {
    label: string;
    value: string;
    icon: string;
    color: string;
    subtext: string;
}

interface TopService {
    name: string;
    count: number;
    revenue: number;
}

interface EmployeePerf {
    name: string;
    branch: string;
    appointments: number;
    revenue: number;
}

@Component({
    selector: 'app-statistics',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './statistics.component.html',
    styleUrls: ['./statistics.component.css']
})
export class StatisticsComponent implements OnInit, AfterViewInit, OnDestroy {

    @ViewChild('revenueChart') revenueChartRef!: ElementRef<HTMLCanvasElement>;
    @ViewChild('statusChart') statusChartRef!: ElementRef<HTMLCanvasElement>;
    @ViewChild('servicesChart') servicesChartRef!: ElementRef<HTMLCanvasElement>;

    private revenueChartInstance: Chart | null = null;
    private statusChartInstance: Chart | null = null;
    private servicesChartInstance: Chart | null = null;

    // Data
    kpis: KPI[] = [];
    topServices: TopService[] = [];
    employeePerf: EmployeePerf[] = [];
    statusData = { pending: 0, completed: 0, cancelled: 0 };

    // Filters
    branches: any[] = [];
    selectedBranchId = 'all';
    isBranchUser = false;
    revenueViewMode: 'day' | 'week' | 'month' = 'day';
    currentDate = new Date();

    // Loading
    loading = true;

    private supabase: any;
    private authSub?: Subscription;
    private themeObserver?: MutationObserver;

    /** Para sucursales devuelve el ownerId, para dueños devuelve su propio uid */
    private get queryUserId(): string {
        if (this.isBranchUser) {
            return localStorage.getItem('ownerId') || '';
        }
        return this.authService.currentUserValue?.id || '';
    }

    constructor(
        private authService: AuthService,
        private cdr: ChangeDetectorRef
    ) {
        this.supabase = this.authService.client;
    }

    ngOnInit() {
        // Detect branch user first
        this.isBranchUser = localStorage.getItem('userRole') === 'sucursal';
        if (this.isBranchUser) {
            const branchId = localStorage.getItem('branchId');
            if (branchId) this.selectedBranchId = branchId;
        }

        // Wait until Supabase has finished checking the session (initialized$ = true)
        this.authSub = combineLatest([
            this.authService.initialized$,
            this.authService.currentUser$
        ]).pipe(
            filter(([initialized]) => initialized),
            take(1)
        ).subscribe(([, user]) => {
            if (user) {
                if (this.isBranchUser) {
                    // Branch users skip loadBranches and go directly to data
                    this.loadAllData();
                } else {
                    this.loadBranches();
                }
            } else {
                this.loading = false;
            }
        });
    }

    ngAfterViewInit() {
        // Escuchar cambios de tema (dark-mode class en body) para repintar gráficas
        if (typeof document !== 'undefined') {
            this.themeObserver = new MutationObserver((mutations) => {
                mutations.forEach((mutation) => {
                    if (mutation.attributeName === 'class') {
                        this.reRenderCharts();
                    }
                });
            });

            this.themeObserver.observe(document.body, {
                attributes: true,
                attributeFilter: ['class']
            });
        }
    }

    ngOnDestroy() {
        this.authSub?.unsubscribe();
        this.themeObserver?.disconnect();
        this.revenueChartInstance?.destroy();
        this.statusChartInstance?.destroy();
        this.servicesChartInstance?.destroy();
    }

    private reRenderCharts() {
        if (this.loading) return;
        
        // Repintar todas las gráficas con los nuevos colores de tema
        if (this.currentRevenueLabels.length > 0) {
            this.renderRevenueChart(this.currentRevenueLabels, this.currentRevenueData);
        }
        this.renderServicesChart();
        this.renderStatusChart();
    }

    async loadBranches() {
        const user = this.authService.currentUserValue;
        if (!user) return;

        const { data } = await this.supabase
            .from('branches')
            .select('id, name')
            .eq('user_id', user.id);

        this.branches = data || [];
        await this.loadAllData();
    }

    async loadAllData() {
        this.loading = true;
        this.cdr.detectChanges();
        
        await Promise.all([
            this.loadKPIs(),
            this.loadRevenueData(),
            this.loadTopServices(),
            this.loadEmployeePerformance(),
            this.loadStatusDistribution()
        ]);
        
        this.loading = false;
        this.cdr.detectChanges();
        
        // Re-render charts now that loading is false and canvases are in the DOM
        if (this.currentRevenueLabels.length > 0) {
            this.renderRevenueChart(this.currentRevenueLabels, this.currentRevenueData);
        }
        this.renderServicesChart();
        this.renderStatusChart();
    }

    private getThemeColors() {
        let isDark = document.body.classList.contains('dark-mode');
        // Fallback for race conditions during initialization
        if (!isDark && typeof localStorage !== 'undefined') {
            isDark = localStorage.getItem('kyros-theme') === 'dark';
        }
        return {
            grid: isDark ? '#111111' : '#f1f5f9',
            text: isDark ? '#888886' : '#64748b',
            titleText: isDark ? '#f0f0ee' : '#334155',
            border: isDark ? '#1e1e1c' : '#ffffff'
        };
    }

    // ========== KPIs ==========
    async loadKPIs() {
        const userId = this.queryUserId;
        if (!userId) return;

        let query = this.supabase
            .from('appointments')
            .select('id, status, client_name, service_id, services(price)')
            .eq('user_id', userId);

        if (this.selectedBranchId !== 'all') {
            query = query.eq('branch_id', this.selectedBranchId);
        }

        const { data: appointments } = await query;
        const all = appointments || [];

        const totalAppointments = all.length;
        const completed = all.filter((a: any) => a.status === 'completed' || a.status === 'completado');
        const totalRevenue = completed.reduce((sum: number, a: any) => {
            const price = a.services?.price || 0;
            return sum + Number(price);
        }, 0);
        const uniqueClients = new Set(all.map((a: any) => a.client_name?.toLowerCase()?.trim())).size;

        this.kpis = [
            {
                label: 'Ingresos Totales',
                value: '$' + totalRevenue.toLocaleString('es-MX', { minimumFractionDigits: 2 }),
                icon: 'attach_money',
                color: '#10b981',
                subtext: 'De citas completadas'
            },
            {
                label: 'Total de Citas',
                value: totalAppointments.toString(),
                icon: 'event_note',
                color: '#3b82f6',
                subtext: 'Todas las citas registradas'
            },
            {
                label: 'Citas Completadas',
                value: completed.length.toString(),
                icon: 'check_circle',
                color: '#8b5cf6',
                subtext: `${totalAppointments > 0 ? Math.round(completed.length / totalAppointments * 100) : 0}% del total`
            },
            {
                label: 'Clientes Únicos',
                value: uniqueClients.toString(),
                icon: 'group',
                color: '#f59e0b',
                subtext: 'Clientes diferentes atendidos'
            }
        ];
    }

    // ========== REVENUE CHART ==========
    async loadRevenueData() {
        const userId = this.queryUserId;
        if (!userId) return;

        const { start, end, labels, groupFn } = this.getDateRange();

        let query = this.supabase
            .from('appointments')
            .select('start_time, services(price)')
            .eq('user_id', userId)
            .in('status', ['completed', 'completado'])
            .gte('start_time', start.toISOString())
            .lte('start_time', end.toISOString());

        if (this.selectedBranchId !== 'all') {
            query = query.eq('branch_id', this.selectedBranchId);
        }

        const { data } = await query;
        const appointments = data || [];

        // Group revenue by label
        const revenueByGroup: number[] = labels.map(() => 0);
        appointments.forEach((apt: any) => {
            const idx = groupFn(new Date(apt.start_time));
            if (idx >= 0 && idx < revenueByGroup.length) {
                revenueByGroup[idx] += Number(apt.services?.price || 0);
            }
        });

        this.currentRevenueLabels = labels;
        this.currentRevenueData = revenueByGroup;

        if (!this.loading) {
            this.renderRevenueChart(labels, revenueByGroup);
        }
    }

    currentRevenueLabels: string[] = [];
    currentRevenueData: number[] = [];

    private getDateRange(): { start: Date; end: Date; labels: string[]; groupFn: (d: Date) => number } {
        const d = new Date(this.currentDate);

        if (this.revenueViewMode === 'day') {
            const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
            const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
            const labels = Array.from({ length: 13 }, (_, i) => `${(i + 8).toString().padStart(2, '0')}:00`);
            return {
                start, end, labels,
                groupFn: (date: Date) => date.getHours() - 8
            };
        } else if (this.revenueViewMode === 'week') {
            const dayOfWeek = d.getDay();
            const monday = new Date(d);
            monday.setDate(d.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
            monday.setHours(0, 0, 0, 0);
            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            sunday.setHours(23, 59, 59, 999);
            const labels = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
            return {
                start: monday, end: sunday, labels,
                groupFn: (date: Date) => {
                    const day = date.getDay();
                    return day === 0 ? 6 : day - 1;
                }
            };
        } else {
            const start = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0);
            const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
            const daysInMonth = end.getDate();
            const numWeeks = Math.ceil(daysInMonth / 7);
            const labels = Array.from({ length: numWeeks }, (_, i) => `Sem ${i + 1}`);
            return {
                start, end, labels,
                groupFn: (date: Date) => Math.floor((date.getDate() - 1) / 7)
            };
        }
    }

    private renderRevenueChart(labels: string[], data: number[]) {
        if (this.revenueChartInstance) {
            this.revenueChartInstance.destroy();
        }

        // Minimum Y scale of 1500 so chart always looks professional
        const maxVal = Math.max(...data, 0);
        const suggestedMax = Math.max(maxVal * 1.2, 1500);

        setTimeout(() => {
            if (!this.revenueChartRef) return;
            const ctx = this.revenueChartRef.nativeElement.getContext('2d');
            if (!ctx) return;

            this.revenueChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Ingresos ($)',
                        data,
                        backgroundColor: 'rgba(25, 118, 210, 0.7)',
                        borderColor: '#1976D2',
                        borderWidth: 1,
                        borderRadius: 6,
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => `$${(ctx.parsed.y ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            suggestedMax: suggestedMax,
                            ticks: {
                                callback: (val) => { const n = Number(val); return `$${n >= 1000 ? (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + 'k' : n}`; },
                                color: this.getThemeColors().text,
                                maxTicksLimit: 7
                            },
                            grid: { color: this.getThemeColors().grid }
                        },
                        x: {
                            ticks: { color: this.getThemeColors().text },
                            grid: { display: false }
                        }
                    },
                    animation: {
                        duration: 2000,
                        easing: 'easeOutQuart'
                    }
                }
            });
        }, 100);
    }

    // ========== TOP SERVICES ==========
    async loadTopServices() {
        const userId = this.queryUserId;
        if (!userId) return;

        let query = this.supabase
            .from('appointments')
            .select('service_id, services(name, price)')
            .eq('user_id', userId)
            .in('status', ['completed', 'completado']);

        if (this.selectedBranchId !== 'all') {
            query = query.eq('branch_id', this.selectedBranchId);
        }

        const { data } = await query;
        const appointments = data || [];

        // Count per service
        const serviceMap = new Map<string, { name: string; count: number; revenue: number }>();
        appointments.forEach((apt: any) => {
            const sid = apt.service_id;
            const name = apt.services?.name || 'Sin servicio';
            const price = Number(apt.services?.price || 0);

            if (serviceMap.has(sid)) {
                const s = serviceMap.get(sid)!;
                s.count++;
                s.revenue += price;
            } else {
                serviceMap.set(sid, { name, count: 1, revenue: price });
            }
        });

        this.topServices = Array.from(serviceMap.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

        if (!this.loading) {
            this.renderServicesChart();
        }
    }

    private renderServicesChart() {
        setTimeout(() => {
            if (this.servicesChartInstance) {
                this.servicesChartInstance.destroy();
            }
            if (!this.servicesChartRef) return;
            const ctx = this.servicesChartRef.nativeElement.getContext('2d');
            if (!ctx) return;

            const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'];

            this.servicesChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: this.topServices.map(s => s.name),
                    datasets: [{
                        label: 'Veces solicitado',
                        data: this.topServices.map(s => s.count),
                        backgroundColor: this.topServices.map((_, i) => colors[i % colors.length]),
                        borderRadius: 6,
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: {
                            beginAtZero: true,
                            ticks: { stepSize: 1, color: this.getThemeColors().text },
                            grid: { color: this.getThemeColors().grid }
                        },
                        y: {
                            ticks: { color: this.getThemeColors().titleText, font: { weight: 'bold' } },
                            grid: { display: false }
                        }
                    },
                    animation: {
                        duration: 2000,
                        easing: 'easeOutQuart'
                    }
                }
            });
        }, 150);
    }

    // ========== EMPLOYEE PERFORMANCE ==========
    async loadEmployeePerformance() {
        const userId = this.queryUserId;
        if (!userId) return;

        let query = this.supabase
            .from('appointments')
            .select('employee_id, employees(first_name, last_name, branches(name)), services(price)')
            .eq('user_id', userId)
            .in('status', ['completed', 'completado']);

        if (this.selectedBranchId !== 'all') {
            query = query.eq('branch_id', this.selectedBranchId);
        }

        const { data } = await query;
        const appointments = data || [];

        const empMap = new Map<string, EmployeePerf>();
        appointments.forEach((apt: any) => {
            const eid = apt.employee_id;
            if (!eid) return;

            const name = `${apt.employees?.first_name || ''} ${apt.employees?.last_name || ''}`.trim();
            const branch = apt.employees?.branches?.name || 'Sin sucursal';
            const price = Number(apt.services?.price || 0);

            if (empMap.has(eid)) {
                const e = empMap.get(eid)!;
                e.appointments++;
                e.revenue += price;
            } else {
                empMap.set(eid, { name, branch, appointments: 1, revenue: price });
            }
        });

        this.employeePerf = Array.from(empMap.values()).sort((a, b) => b.revenue - a.revenue);
    }

    // ========== STATUS DISTRIBUTION ==========
    async loadStatusDistribution() {
        const userId = this.queryUserId;
        if (!userId) return;

        let query = this.supabase
            .from('appointments')
            .select('status')
            .eq('user_id', userId);

        if (this.selectedBranchId !== 'all') {
            query = query.eq('branch_id', this.selectedBranchId);
        }

        const { data } = await query;
        const appointments = data || [];

        this.statusData = {
            pending: appointments.filter((a: any) => a.status === 'pending' || a.status === 'confirmed').length,
            completed: appointments.filter((a: any) => a.status === 'completed' || a.status === 'completado').length,
            cancelled: appointments.filter((a: any) => a.status === 'cancelled').length,
        };

        if (!this.loading) {
            this.renderStatusChart();
        }
    }

    private renderStatusChart() {
        setTimeout(() => {
            if (this.statusChartInstance) {
                this.statusChartInstance.destroy();
            }
            if (!this.statusChartRef) return;
            const ctx = this.statusChartRef.nativeElement.getContext('2d');
            if (!ctx) return;

            this.statusChartInstance = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Pendientes / Confirmadas', 'Completadas', 'Canceladas'],
                    datasets: [{
                        data: [this.statusData.pending, this.statusData.completed, this.statusData.cancelled],
                        backgroundColor: ['#f59e0b', '#10b981', '#ef4444'],
                        borderWidth: 3,
                        borderColor: this.getThemeColors().border,
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '65%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { padding: 20, usePointStyle: true, color: this.getThemeColors().titleText }
                        }
                    },
                    animation: {
                        animateRotate: true,
                        animateScale: true,
                        duration: 2000,
                        easing: 'easeOutQuart'
                    }
                }
            });
        }, 200);
    }

    // ========== NAVIGATION ==========
    onBranchChange() {
        this.loadAllData();
    }

    setRevenueView(mode: 'day' | 'week' | 'month') {
        this.revenueViewMode = mode;
        this.loadRevenueData();
    }

    navigateDate(direction: number) {
        if (this.revenueViewMode === 'day') {
            this.currentDate.setDate(this.currentDate.getDate() + direction);
        } else if (this.revenueViewMode === 'week') {
            this.currentDate.setDate(this.currentDate.getDate() + (direction * 7));
        } else {
            this.currentDate.setMonth(this.currentDate.getMonth() + direction);
        }
        this.currentDate = new Date(this.currentDate);
        this.loadRevenueData();
    }

    get currentDateLabel(): string {
        const d = this.currentDate;
        const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

        if (this.revenueViewMode === 'day') {
            return `${days[d.getDay()]}, ${d.getDate()} De ${months[d.getMonth()]} De ${d.getFullYear()}`;
        } else if (this.revenueViewMode === 'week') {
            const dayOfWeek = d.getDay();
            const monday = new Date(d);
            monday.setDate(d.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            return `${monday.getDate()} - ${sunday.getDate()} De ${months[monday.getMonth()]} De ${monday.getFullYear()}`;
        } else {
            return `${months[d.getMonth()]} De ${d.getFullYear()}`;
        }
    }

    get revenueTotal(): number {
        return this.kpis.length > 0 ? parseFloat(this.kpis[0].value.replace('$', '').replace(/,/g, '')) || 0 : 0;
    }
}
