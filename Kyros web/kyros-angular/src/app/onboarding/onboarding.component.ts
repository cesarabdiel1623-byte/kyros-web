import { Component, OnInit, NgZone, ChangeDetectorRef, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../auth.service';

interface Plan {
  id: number;
  code: string;
  name: string;
  price_mxn: number;
  max_branches: number;
  max_employees_per_branch: number | null;
  description: string;
}

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="onboarding-page">
  <!-- Header -->
      <div class="onboarding-header">
        <div class="header-top">
          <h1 class="header-title">Elige tu Plan</h1>
          <button class="close-btn" (click)="exit()" *ngIf="hasActiveSubscription" title="Volver al tablero">
            <span class="material-icons">close</span>
          </button>
        </div>
        <p class="header-subtitle">Selecciona el plan que mejor se adapte a tu negocio</p>
        
        <!-- User Info & Logout -->
        <div class="user-session-info" *ngIf="userEmail">
          <span class="session-email">Suscripción para: <strong>{{userEmail}}</strong></span>
          <button class="logout-link-btn" (click)="logout()">Cambiar cuenta</button>
        </div>
      </div>

      <!-- Content -->
      <div class="onboarding-body">
        <button class="compare-btn" (click)="showInfoModal = true">
          <span class="material-icons">info_outline</span>
          Comparar planes en detalle
        </button>

        <!-- Plan Cards -->
        <div class="plans-row">
          <div
            *ngFor="let plan of plans"
            class="plan-card"
            [class.selected]="selectedPlanId === plan.id"
            [class.trial-highlight]="plan.code === 'basic' && !trialRedeemed"
            [ngClass]="getPlanCardClass(plan)"
            (click)="selectPlan(plan.id)"
          >
            <div class="plan-banner">
              <div class="plan-pricing-container">
                <ng-container *ngIf="plan.code === 'basic' && !trialRedeemed; else normalBadge">
                  <span class="price-strikethrough">{{ plan.price_mxn }} MXN</span>
                  <span class="price-trial-highlight">0 MXN / 15 días</span>
                </ng-container>
                <ng-template #normalBadge>
                  <span class="plan-badge-label">{{ plan.price_mxn }} MXN/mes</span>
                </ng-template>
              </div>
              <h3 class="plan-banner-name">{{ plan.name }}</h3>
              <span class="material-icons plan-check" *ngIf="selectedPlanId === plan.id">check_circle</span>
            </div>

            <div class="plan-body">
              <p class="plan-desc">{{ plan.description }}</p>
              <ul class="plan-features">
                <li>
                  <span class="material-icons feat-icon">check</span>
                  {{ plan.max_branches }} Sucursal{{ plan.max_branches > 1 ? '(es)' : '' }}
                </li>
                <li>
                  <span class="material-icons feat-icon">check</span>
                  {{ plan.max_employees_per_branch }} Empleados/suc
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="footer-section">
          <div class="total-row">
            <span class="total-label">Total mensual</span>
            <span class="total-amount">{{ getTotalPrice() }} MXN</span>
          </div>

          <button
            class="cta-btn"
            (click)="activatePlan()"
            [disabled]="loading || !selectedPlanId"
          >
            {{ loading ? 'Procesando...' : getButtonText() }}
          </button>
        </div>

        <p class="error-msg" *ngIf="errorMsg">{{ errorMsg }}</p>
      </div>
    </div>

    <!-- Info Modal -->
    <div class="modal-overlay" *ngIf="showInfoModal" (click)="showInfoModal = false">
      <div class="modal-content" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <span class="material-icons">info</span>
          Información de Planes
        </div>

        <div class="modal-body">
          <h3 class="modal-section-title">
            <span class="material-icons">table_chart</span>
            Comparativa de Planes
          </h3>

          <div class="comparison-table">
            <div class="table-row table-header-row">
              <div class="table-cell feature-cell">Característica</div>
              <div class="table-cell">Básico</div>
              <div class="table-cell">Avanzado</div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Precio mensual</div>
              <div class="table-cell">$349 MXN</div>
              <div class="table-cell">$599 MXN</div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Sucursales</div>
              <div class="table-cell">2</div>
              <div class="table-cell">6</div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Empleados por sucursal</div>
              <div class="table-cell">4</div>
              <div class="table-cell">8</div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Gestión de servicios</div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Calendario de citas</div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Recepción de clientes</div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Asistente IA (Bot)</div>
              <div class="table-cell"><span class="material-icons check-no">cancel</span></div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Soporte técnico</div>
              <div class="table-cell">Estándar</div>
              <div class="table-cell">Prioritario</div>
            </div>

            <div class="table-row">
              <div class="table-cell feature-cell">Estadísticas avanzadas</div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
            </div>
            <div class="table-row">
              <div class="table-cell feature-cell">Pagos con Stripe</div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
              <div class="table-cell"><span class="material-icons check-yes">check_circle</span></div>
            </div>
          </div>

          <h3 class="modal-section-title included-title">
            <span class="material-icons">verified</span>
            Todos los planes incluyen
          </h3>
          <ul class="included-list">
            <li>Sistema de reservas para clientes</li>
            <li>Gestión de servicios y empleados</li>
            <li>Calendario de citas en tiempo real</li>
            <li>Configuración de horarios</li>
            <li>Actualizaciones automáticas</li>
          </ul>
        </div>

        <div class="modal-footer">
          <button class="modal-close-btn" (click)="showInfoModal = false">Entendido</button>
        </div>
      </div>
    </div>
  `,
  styleUrl: './onboarding.component.css'
})
export class OnboardingComponent implements OnInit {
  plans: Plan[] = [];
  selectedPlanId: number | null = null;
  loading = false;
  errorMsg = '';
  showInfoModal = false;
  hasActiveSubscription = false;
  trialRedeemed = false;
  userEmail: string | null = null;

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: object
  ) { }

  async ngOnInit() {
    this.applyTheme();
    // Check if returning from Stripe payment
    this.route.queryParams.subscribe(params => {
      if (params['payment'] === 'success') {
        this.handlePaymentSuccess();
      }
    });

    const user = this.auth.currentUserValue;
    if (user) {
      this.userEmail = user.email || null;
      try {
        const { data } = await this.auth.client
          .from('subscriptions')
          .select('id, status, trial_redeemed')
          .eq('user_id', user.id)
          .single();
        if (data) {
          this.hasActiveSubscription = data.status === 'active' || data.status === 'trialing';
          this.trialRedeemed = data.trial_redeemed || false;
        }
      } catch (e) {
        this.hasActiveSubscription = false;
      }
    }

    await this.loadPlans();
  }

  async handlePaymentSuccess() {
    console.log('[STRIPE] handlePaymentSuccess called');
    const pendingPlanId = localStorage.getItem('pending_plan_id');
    console.log('[STRIPE] pending_plan_id:', pendingPlanId);
    if (!pendingPlanId) {
      console.warn('[STRIPE] No pending_plan_id found, aborting');
      return;
    }

    this.loading = true;
    this.errorMsg = '';

    // Wait for auth session to restore
    console.log('[STRIPE] Waiting for user session...');
    const user = await this.waitForUser();
    console.log('[STRIPE] User resolved:', user?.id || 'null');

    if (!user) {
      this.ngZone.run(() => {
        this.errorMsg = 'Sesión expirada. Inicia sesión e intenta de nuevo.';
        this.loading = false;
        this.cdr.detectChanges();
      });
      return;
    }

    try {
      const periodEnd = new Date();
      periodEnd.setMonth(periodEnd.getMonth() + 1);

      console.log('[STRIPE] Upserting subscription:', { user_id: user.id, plan_id: pendingPlanId });
      const { error } = await this.auth.client
        .from('subscriptions')
        .upsert({
          user_id: user.id,
          plan_id: parseInt(pendingPlanId),
          status: 'active',
          current_period_end: periodEnd.toISOString(),
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      localStorage.removeItem('pending_plan_id');

      if (!error) {
        console.log('[STRIPE] ✅ Subscription saved! Navigating to dashboard...');
        this.ngZone.run(() => {
          this.router.navigate(['/main/calendar']);
        });
      } else {
        console.error('[STRIPE] Error:', error);
        this.ngZone.run(() => {
          this.errorMsg = 'Error guardando suscripción: ' + error.message;
          this.loading = false;
          this.cdr.detectChanges();
        });
      }
    } catch (e: any) {
      console.error('[STRIPE] Exception:', e);
      this.ngZone.run(() => {
        this.errorMsg = 'Error: ' + e.message;
        this.loading = false;
        this.cdr.detectChanges();
      });
    }
  }

  waitForUser(): Promise<any> {
    return new Promise((resolve) => {
      // Check immediately
      const user = this.auth.currentUserValue;
      if (user) {
        console.log('[STRIPE] User available immediately');
        resolve(user);
        return;
      }

      console.log('[STRIPE] User not available yet, subscribing to auth...');
      // Subscribe to the observable to get notified when user is available
      const sub = this.auth.currentUser$.subscribe(u => {
        if (u) {
          console.log('[STRIPE] User arrived via observable:', u.id);
          sub.unsubscribe();
          clearTimeout(timeout);
          resolve(u);
        }
      });

      // Timeout after 15 seconds
      const timeout = setTimeout(() => {
        console.warn('[STRIPE] Timeout waiting for user (15s)');
        sub.unsubscribe();
        resolve(null);
      }, 15000);
    });
  }

  async loadPlans() {
    const { data, error } = await this.auth.client
      .from('plans')
      .select('*')
      .eq('active', true)
      .order('id');

    this.ngZone.run(() => {
      if (data) {
        this.plans = data.filter(p => p.code !== 'free');
        // Pre-select the basic plan
        const basicPlan = this.plans.find(p => p.code === 'basic');
        if (basicPlan) {
          this.selectedPlanId = basicPlan.id;
        }
      }
      if (error) {
        console.error('Error loading plans:', error);
        this.errorMsg = 'Error cargando planes';
      }
      this.cdr.detectChanges();
    });
  }

  async logout() {
    await this.auth.signOut();
    this.router.navigate(['/login']);
  }

  selectPlan(planId: number) {
    this.selectedPlanId = planId;
  }

  getTotalPrice(): number {
    const plan = this.plans.find(p => p.id === this.selectedPlanId);
    return plan ? +plan.price_mxn : 0;
  }

  getPlanCardClass(plan: any): string {
    if (plan.code === 'free') return 'card-free';
    if (plan.code === 'basic') return 'card-basic';
    if (plan.code === 'regular') return 'card-regular';
    return '';
  }

  getButtonText(): string {
    const plan = this.plans.find(p => p.id === this.selectedPlanId);
    if (!plan) return 'SELECCIONA UN PLAN';
    
    // Si es elegible para prueba en el plan básico
    if (plan.code === 'basic' && !this.trialRedeemed) {
      return 'INICIAR PRUEBA DE 15 DÍAS';
    }
    
    return 'CONTINUAR Y PAGAR ' + plan.price_mxn + ' MXN';
  }

  async activateTrial() {
    this.loading = true;
    this.errorMsg = '';
    
    try {
      const user = this.auth.currentUserValue;
      if (!user) throw new Error('No se encontró usuario');

      const basicPlan = this.plans.find(p => p.code === 'basic');
      if (!basicPlan) throw new Error('Plan básico no disponible');

      const trialEnd = new Date();
      trialEnd.setDate(trialEnd.getDate() + 15);

      const { error } = await this.auth.client
        .from('subscriptions')
        .upsert({
          user_id: user.id,
          plan_id: basicPlan.id,
          status: 'trialing',
          current_period_end: trialEnd.toISOString(),
          trial_redeemed: true,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (error) throw error;
      
      this.ngZone.run(() => {
        this.router.navigate(['/main/calendar']);
      });
    } catch (err: any) {
      console.error('Error activating trial:', err);
      this.errorMsg = 'Error al activar prueba: ' + (err.message || 'Intenta de nuevo');
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  async activatePlan() {
    if (!this.selectedPlanId) return;

    const plan = this.plans.find(p => p.id === this.selectedPlanId);
    if (plan?.code === 'basic' && !this.trialRedeemed) {
      return this.activateTrial();
    }

    this.loading = true;
    this.errorMsg = '';
    
    try {
      const user = this.auth.currentUserValue;
      if (!user) throw new Error('No se encontró usuario');

      const selectedPlan = this.plans.find(p => p.id === this.selectedPlanId);
      if (!selectedPlan) throw new Error('Plan no encontrado');

      // FREE plan: save directly to DB
      if (+selectedPlan.price_mxn === 0) {
        const { error } = await this.auth.client
          .from('subscriptions')
          .upsert({
            user_id: user.id,
            plan_id: this.selectedPlanId,
            status: 'active',
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id' });

        if (error) throw error;
        this.router.navigate(['/main/calendar']);
        return;
      }

      // PAID plan: redirect to Stripe Checkout
      localStorage.setItem('pending_plan_id', String(this.selectedPlanId));
      const session = await this.auth.client.functions.invoke('create-checkout', {
        body: {
          plan_id: this.selectedPlanId,
          success_url: window.location.origin + '/onboarding?payment=success',
          cancel_url: window.location.origin + '/onboarding?payment=cancelled'
        }
      });

      if (session.error) throw new Error(session.error.message || 'Error al crear sesión de pago');

      const data = session.data as any;
      if (data?.url) {
        // Redirect to Stripe Checkout
        window.location.href = data.url;
      } else {
        throw new Error('No se pudo obtener la URL de pago');
      }

    } catch (err: any) {
      console.error('Error activating plan:', err);
      this.errorMsg = 'Error: ' + (err.message || 'Intenta de nuevo');
    } finally {
      this.loading = false;
    }
  }

  exit() {
    // Navigate back without signing out
    this.router.navigate(['/main/calendar']);
  }

  private applyTheme() {
    if (isPlatformBrowser(this.platformId)) {
      const saved = localStorage.getItem('kyros-theme');
      if (saved === 'dark') {
        document.body.classList.add('dark-mode');
        document.documentElement.classList.add('dark-mode');
      } else {
        document.body.classList.remove('dark-mode');
        document.documentElement.classList.remove('dark-mode');
      }
    }
  }
}
