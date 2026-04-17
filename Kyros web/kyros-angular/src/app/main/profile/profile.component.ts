import { Component, OnInit, OnDestroy, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../auth.service';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-profile',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="profile-container">
      <div class="profile-header">
         <div class="avatar-container">
            <img [src]="profile.avatar_url || 'assets/default-avatar.png'" class="avatar-img" (error)="onImgError($event)">
         </div>
         
         <!-- Display Name or Fallback -->
         <h2 class="user-name">{{profile.full_name || (isBranchUser ? 'Operador' : 'Usuario')}}</h2>
         <p class="user-email">{{profile.email}}</p>
         
         <!-- Badge diferente para dueño vs sucursal -->
         <div class="business-badge" *ngIf="!isBranchUser">
            {{profile.business_name}}
         </div>
         <div class="branch-user-badge" *ngIf="isBranchUser">
            <span class="material-icons" style="font-size:16px; margin-right:6px;">store</span>
            Sucursal: {{branchName}}
         </div>
      </div>
      
      <div class="menu-list">
          <!-- Configuración: solo para dueños -->
          <div class="menu-item" *ngIf="!isBranchUser" (click)="navigate('settings')">
             <div class="icon-box"><span class="material-icons">settings</span></div>
             <div class="text-content">
                <h3>Configuración de Cuenta</h3>
                <p>Datos personales y del negocio</p>
             </div>
             <span class="material-icons arrow">chevron_right</span>
          </div>
          
          <div class="menu-item" (click)="navigate('help')">
             <div class="icon-box"><span class="material-icons">help_outline</span></div>
             <div class="text-content">
                <h3>Ayuda y Soporte</h3>
                <p>Centro de ayuda y contacto</p>
             </div>
             <span class="material-icons arrow">chevron_right</span>
          </div>

          <!-- Mercado Pago Settings: solo para dueños -->
          <div class="menu-item mp-item" *ngIf="!isBranchUser" [class.expanded]="showMpConfig">
             <div class="mp-header" (click)="showMpConfig = !showMpConfig">
               <div class="icon-box"><span class="material-icons">payments</span></div>
               <div class="text-content">
                  <h3>Pagos con Mercado Pago</h3>
                  <p>Configura el cobro mediante links</p>
               </div>
               <span class="material-icons arrow">{{ showMpConfig ? 'expand_less' : 'expand_more' }}</span>
             </div>
             
             <div class="mp-body" *ngIf="showMpConfig">
               <div class="mp-switch-row">
                 <span>Habilitar cobros</span>
                 <label class="switch">
                   <input type="checkbox" [(ngModel)]="enableMpPayments" (change)="saveMpConfig(false)">
                   <span class="slider round"></span>
                 </label>
               </div>
               <div class="mp-input-group" *ngIf="enableMpPayments">
                 <label>Tu Access Token de MercadoPago</label>
                 <div class="input-wrapper">
                    <span class="material-icons input-icon">key</span>
                    <input type="password" [(ngModel)]="mpAccessToken" placeholder="Pega aquí tu Access Token..." class="mp-input">
                 </div>
                 <button class="mp-btn" (click)="saveMpConfig()" [disabled]="isSavingMp">
                    {{ isSavingMp ? 'Guardando...' : 'Guardar Token' }}
                 </button>
               </div>
             </div>
          </div>
      </div>

      <!-- Subscription Card: solo para dueños (Testing: hides if canceled) -->
      <div class="subscription-card" *ngIf="!isBranchUser && subscription && subscription.status !== 'canceled'">
         <h3 class="sub-title">
           <span class="material-icons">credit_card</span>
           Tu Suscripción
         </h3>
          <div class="current-plan" [ngClass]="getPlanClass()">
            <span class="plan-badge">PLAN ACTUAL</span>
            <span class="trial-indicator" *ngIf="subscription.status === 'trialing'">PRUEBA ACTIVA</span>
            <h4 class="plan-name">{{ subscription.plans?.name || 'Sin plan' }}</h4>
            <div class="expiry-info" *ngIf="getExpiryMessage()">
               {{ getExpiryMessage() }}
            </div>
          </div>
         <div class="plan-limits">
           <div class="limit-item">
             <span class="material-icons check-icon">check_circle</span>
             {{ subscription.plans?.max_branches }} Sucursal{{ subscription.plans?.max_branches > 1 ? 'es' : '' }}
           </div>
           <div class="limit-item">
             <span class="material-icons check-icon">check_circle</span>
             {{ subscription.plans?.max_employees_per_branch }} Empleados por sucursal
           </div>
           <div class="limit-item">
             <span class="material-icons check-icon">check_circle</span>
             Calendario de citas
           </div>
           <div class="limit-item">
             <span class="material-icons check-icon">check_circle</span>
             Gestión de servicios
           </div>
         </div>
         <div class="subscription-actions">
            <button *ngIf="subscription.plans?.code !== 'regular'" 
                    class="update-plan-btn" (click)="goToOnboarding()"
                    [attr.style]="'background-color: #1976D2 !important; color: white !important; border: none !important; box-shadow: none !important;'">
              <span class="material-icons">swap_horiz</span> Actualizar Plan
            </button>
           
            <button *ngIf="subscription.plans?.code && subscription.plans?.code !== 'free'" 
                    class="cancel-plan-btn" (click)="cancelPlan()"
                    [attr.style]="'background-color: #e11d48 !important; color: white !important; border: none !important; box-shadow: none !important;'">
              Finalizar Plan Actual
            </button>
         </div>
      </div>

      <!-- No Subscription: solo para dueños (Testing: shows if canceled) -->
      <div class="subscription-card" *ngIf="!isBranchUser && subscriptionLoaded && (!subscription || subscription.status === 'canceled')">
         <h3 class="sub-title">
           <span class="material-icons">credit_card</span>
           Tu Suscripción
         </h3>
         <p style="color:#888; margin: 0 0 16px;">Aún no tienes un plan activo.</p>
         <button class="update-plan-btn" (click)="goToOnboarding()"
                 [attr.style]="'background-color: #1976D2 !important; color: white !important; border: none !important; box-shadow: none !important;'">
           <span class="material-icons">rocket_launch</span> Elegir un Plan
         </button>
      </div>
      
      <div class="spacer"></div>
      
      <button class="logout-btn" (click)="signOut()"
              [attr.style]="'background-color: #e11d48 !important; color: white !important; border: none !important; box-shadow: none !important;'">
          <span class="material-icons">logout</span>
          Cerrar Sesión
      </button>
    </div>
  `,
    styles: [`
    .profile-container { 
        padding: 24px; background: #fdfafc; height: 100%; overflow-y: auto; 
        display: flex; flex-direction: column; align-items: center;
        box-sizing: border-box;
    }
    
    .profile-header { display: flex; flex-direction: column; align-items: center; margin-bottom: 40px; margin-top: 20px; }
    
    .avatar-container { position: relative; width: 100px; height: 100px; margin-bottom: 16px; }
    .avatar-img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 4px solid white; box-shadow: 0 4px 10px rgba(0,0,0,0.1); }
    
    .user-name { font-size: 24px; font-weight: bold; margin: 0 0 4px; color: #333; }
    .user-email { color: #666; font-size: 14px; margin: 0 0 16px; }
    
    .business-badge { 
        background: #e3f2fd; color: #1976D2; padding: 8px 16px; 
        border-radius: 20px; font-weight: bold; font-size: 14px;
    }

    .branch-user-badge {
        display: flex; align-items: center;
        background: linear-gradient(135deg, #e3f2fd, #bbdefb); color: #1565C0;
        padding: 8px 18px; border-radius: 20px; font-weight: 700; font-size: 14px;
        border: 1px solid #90caf9;
    }
    
    .menu-list { width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 16px; }
    
    .menu-item { 
        background: white; padding: 16px; border-radius: 16px; 
        display: flex; align-items: center; cursor: pointer;
        box-shadow: 0 2px 5px rgba(0,0,0,0.03); border: 1px solid #f0f0f0;
        transition: transform 0.1s;
    }
    .menu-item:active { transform: scale(0.98); }
    
    .icon-box { 
        width: 40px; height: 40px; background: #e3f2fd; border-radius: 50%; 
        display: flex; align-items: center; justify-content: center; color: #1976D2; margin-right: 16px;
    }
    
    .text-content { flex: 1; }
    .text-content h3 { margin: 0 0 2px; font-size: 16px; font-weight: 600; color: #333; }
    .text-content p { margin: 0; color: #888; font-size: 12px; }
    .arrow { color: #ccc; transition: transform 0.2s; }
    
    /* MP Settings */
    .mp-item { flex-direction: column; align-items: stretch; padding: 0; overflow: hidden; }
    .mp-header { display: flex; align-items: center; padding: 16px; cursor: pointer; }
    .mp-item.expanded .mp-header { border-bottom: 1px solid #f0f0f0; background: #fafafa; }
    .mp-item.expanded .arrow { transform: rotate(180deg); }
    .mp-body { padding: 16px; background: #fafafa; display: flex; flex-direction: column; gap: 16px; }
    
    .mp-switch-row { display: flex; align-items: center; justify-content: space-between; font-size: 14px; font-weight: 500; }
    .switch { position: relative; display: inline-block; width: 44px; height: 24px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #ccc; transition: .4s; }
    .slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .4s; }
    input:checked + .slider { background-color: #0288D1; }
    input:checked + .slider:before { transform: translateX(20px); }
    .slider.round { border-radius: 24px; }
    .slider.round:before { border-radius: 50%; }

    .mp-input-group label { display: block; font-size: 12px; color: #555; margin-bottom: 6px; }
    .input-wrapper { display: flex; align-items: center; background: white; border: 1px solid #ddd; border-radius: 8px; padding: 0 12px; }
    .input-icon { font-size: 18px; color: #888; margin-right: 8px; }
    .mp-input { flex: 1; border: none; padding: 10px 0; outline: none; font-size: 14px; color: #333; }
    .mp-btn { margin-top: 12px; width: 100%; padding: 10px; background: #0288D1; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: 0.2s; }
    .mp-btn:hover { background: #0277bd; }
    .mp-btn:disabled { opacity: 0.7; cursor: not-allowed; }
    
    /* Subscription Card */
    .subscription-card {
        width: 100%; max-width: 400px; background: white; border-radius: 16px;
        padding: 20px; margin-top: 16px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06); border: 1px solid #f0f0f0;
    }
    .sub-title {
        display: flex; align-items: center; gap: 8px;
        font-size: 18px; font-weight: 700; color: #333; margin: 0 0 16px;
    }
    .plan-free {
        background: linear-gradient(135deg, #757575, #9e9e9e);
    }
    .plan-basic {
        background: linear-gradient(135deg, #bf8c2e, #e6b84d, #d4a736);
    }
    .plan-regular {
        background: linear-gradient(135deg, #1565c0, #7c4dff, #e91e63, #ff6f00);
        background-size: 300% 300%;
        animation: chromatic 4s ease infinite;
    }
    .trial-indicator {
        position: absolute;
        top: 10px;
        right: 12px;
        background: rgba(255, 255, 255, 0.25);
        color: white;
        padding: 4px 10px;
        border-radius: 20px;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.5px;
        backdrop-filter: blur(4px);
        border: 1px solid rgba(255, 255, 255, 0.3);
    }
    .current-plan {
        position: relative;
        border-radius: 12px; padding: 16px; margin-bottom: 16px;
    }
    @keyframes chromatic {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
    }
    .plan-badge {
        font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.8);
        letter-spacing: 1px;
    }
    .plan-name {
        font-size: 20px; font-weight: 800; color: white; margin: 4px 0 0;
    }
    .expiry-info {
        font-size: 11px; font-weight: 600; color: rgba(255,255,255,0.9);
        margin-top: 4px; padding-top: 4px; border-top: 1px solid rgba(255,255,255,0.2);
    }
    .plan-limits {
        display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px;
    }
    .limit-item {
        display: flex; align-items: center; gap: 6px;
        font-size: 13px; color: #555;
    }
    .check-icon { font-size: 18px; color: #4caf50; }
    .subscription-actions {
        display: flex; flex-direction: column; gap: 8px; width: 100%;
    }
    .update-plan-btn {
        width: 100%; padding: 12px; background: #e3f2fd; color: #1976D2;
        border: none; border-radius: 12px; font-size: 14px; font-weight: 600;
        cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;
        transition: background 0.2s;
    }
    .update-plan-btn:hover { background: #d0e7fb; }
    
    .cancel-plan-btn {
        width: 100%; padding: 12px; background: #e11d48; color: white;
        border: none; border-radius: 12px; font-size: 13px; font-weight: 600;
        cursor: pointer; text-align: center;
        transition: all 0.2s;
    }
    .cancel-plan-btn:hover { background: #be123c; }
    
    .spacer { flex: 1; min-height: 24px; }
    
    .logout-btn { 
        width: 100%; max-width: 400px; padding: 16px; 
        background: #e11d48; border: none; color: white; 
        border-radius: 30px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
        margin-bottom: 24px; box-shadow: 0 4px 12px rgba(225, 29, 72, 0.2); transition: all 0.2s;
    }
    .logout-btn:hover { background: #be123c; transform: translateY(-1px); }
  `]
})
export class ProfileComponent implements OnInit, OnDestroy {
    isBranchUser = false;
    branchName = '';
    profile: any = {
        email: '',
        full_name: '',
        avatar_url: null,
        business_name: 'Barbería Kyros'
    };
    subscription: any = null;
    subscriptionLoaded = false;
    
    // MP Settings
    showMpConfig = false;
    enableMpPayments = false;
    mpAccessToken = '';
    isSavingMp = false;
    businessId: string | null = null;
    businessUserId: string | null = null;
    private mpRealtimeChannel: any = null;

    constructor(
        private auth: AuthService,
        private router: Router,
        private ngZone: NgZone,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit() {
        // Detect if logged in as branch user
        this.isBranchUser = localStorage.getItem('userRole') === 'sucursal';

        // Subscribe to auth state updates
        this.auth.currentUser$.subscribe(user => {
            if (user) {
                this.updateProfile(user);
                if (!this.isBranchUser) {
                    this.loadSubscription(user.id);
                } else {
                    // Branch user: load branch name
                    this.loadBranchName();
                    this.subscriptionLoaded = true;
                }
            }
        });
    }

    ngOnDestroy() {
        if (this.mpRealtimeChannel) {
            this.auth.client.removeChannel(this.mpRealtimeChannel);
            this.mpRealtimeChannel = null;
        }
    }

    async loadBranchName() {
        const branchId = localStorage.getItem('branchId');
        console.log('[Profile] branchId from localStorage:', branchId);
        if (!branchId) {
            // Fallback: try to load from user_profiles
            try {
                const { data: profile } = await this.auth.client
                    .from('user_profiles')
                    .select('branch_id, branches(name)')
                    .eq('id', (await this.auth.client.auth.getUser()).data.user?.id)
                    .maybeSingle();
                const name = (profile as any)?.branches?.name;
                if (name) {
                    this.ngZone.run(() => {
                        this.branchName = name;
                        this.cdr.detectChanges();
                    });
                }
            } catch (e) {
                console.error('Error loading branch name from profile', e);
            }
            return;
        }
        try {
            const { data, error } = await this.auth.client
                .from('branches')
                .select('name')
                .eq('id', branchId)
                .maybeSingle();
            console.log('[Profile] branch query result:', data, error);
            if (data?.name) {
                this.ngZone.run(() => {
                    this.branchName = data.name;
                    this.cdr.detectChanges();
                });
            } else {
                // RLS might be blocking — try via user_profiles join
                const { data: profile } = await this.auth.client
                    .from('user_profiles')
                    .select('branch_id, branches(name)')
                    .eq('id', (await this.auth.client.auth.getUser()).data.user?.id)
                    .maybeSingle();
                const name = (profile as any)?.branches?.name;
                console.log('[Profile] fallback branch name from user_profiles:', name);
                if (name) {
                    this.ngZone.run(() => {
                        this.branchName = name;
                        this.cdr.detectChanges();
                    });
                }
            }
        } catch (e) {
            console.error('Error loading branch name', e);
        }
    }

    updateProfile(user: any) {
        this.ngZone.run(() => {
            if (user) {
                const meta = user.user_metadata || {};
                this.profile.email = user.email;
                this.profile.full_name = meta['full_name'] || meta['name'] || '';
                this.profile.business_name = meta['business_name'] || 'Barbería Kyros';

                let avatarUrl = meta['avatar_url'] || meta['picture'] || meta['photo_url'];
                if (avatarUrl) {
                    this.profile.avatar_url = avatarUrl;
                }

                // Attempt recovery if avatar is missing
                if (!this.profile.avatar_url) {
                    this.recoverAvatar(user.id);
                }
                
                if (!this.isBranchUser) {
                    this.loadMpConfig(user.id);
                }
            }
            this.cdr.detectChanges();
        });
    }

    async recoverAvatar(userId: string) {
        try {
            const { data: files } = await this.auth.client.storage.from('avatars').list(userId);
            if (files && files.length > 0) {
                const profileImg = files.find(f => f.name.startsWith('profile.')) || files[0];
                if (profileImg) {
                    const { data: publicUrlData } = this.auth.client.storage
                        .from('avatars')
                        .getPublicUrl(`${userId}/${profileImg.name}`);

                    this.ngZone.run(() => {
                        this.profile.avatar_url = publicUrlData.publicUrl;
                        this.cdr.detectChanges();
                    });
                }
            }
        } catch (e) {
            console.error('Avatar recovery failed', e);
        }
    }

    onImgError(event: any) {
        const name = this.profile.full_name || 'Usuario';
        event.target.src = 'https://ui-avatars.com/api/?name=' + name + '&background=random';
    }

    navigate(path: string) {
        if (path === 'settings') {
            this.router.navigate(['/main/profile/settings']);
        } else if (path === 'help') {
            this.router.navigate(['/main/profile/help']);
        }
    }

    async loadSubscription(userId: string) {
        try {
            const { data, error } = await this.auth.client
                .from('subscriptions')
                .select(`*, plans (*)`)
                .eq('user_id', userId)
                .single();

            this.ngZone.run(() => {
                if (data) {
                    this.subscription = data;
                    // Auto-redirect if canceled
                    if (data.status === 'canceled') {
                        this.router.navigate(['/onboarding']);
                    }
                } else {
                    // Auto-redirect if no subscription
                    this.router.navigate(['/onboarding']);
                }
                this.subscriptionLoaded = true;
                this.cdr.detectChanges();
            });
        } catch (e) {
            this.ngZone.run(() => {
                this.subscriptionLoaded = true;
                // Redirect on error (likely no sub)
                this.router.navigate(['/onboarding']);
                this.cdr.detectChanges();
            });
        }
    }

    async upgradePlan(planCode: string) {
        // TODO: Integrate Stripe checkout for paid plans
        alert('La integración con Stripe para pagos está en desarrollo. Por ahora puedes usar el plan gratuito.');
    }

    getPlanClass(): string {
        const code = this.subscription?.plans?.code;
        if (code === 'basic') return 'plan-basic';
        if (code === 'regular') return 'plan-regular';
        return 'plan-free';
    }

    goToOnboarding() {
        this.router.navigate(['/onboarding']);
    }

    getExpiryMessage(): string {
        if (!this.subscription) return '';
        const date = this.subscription.status === 'trialing' 
            ? this.subscription.trial_end 
            : this.subscription.current_period_end;
        
        if (!date) return '';
        
        const formattedDate = new Date(date).toLocaleDateString('es-ES', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });

        if (this.subscription.status === 'trialing') {
            return `Tu prueba termina el: ${formattedDate}`;
        }
        if (this.subscription.status === 'canceled') {
            return `Tus beneficios terminan el: ${formattedDate}`;
        }
        return `Vence el: ${formattedDate}`;
    }

    async cancelPlan() {
        if (confirm('¿Estás seguro de que deseas cancelar tu suscripción actual? Perderás los beneficios de tu plan.')) {
            try {
                if (this.subscription) {
                    const { error } = await this.auth.client
                        .from('subscriptions')
                        .update({ 
                            status: 'canceled',
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', this.subscription.id);
                        
                    if (!error) {
                        alert('Tu suscripción ha sido cancelada.');
                        this.loadSubscription(this.subscription.user_id);
                    } else {
                        alert('Hubo un problema al cancelar la suscripción.');
                    }
                }
            } catch (e) {
                console.error('Error canceling plan', e);
            }
        }
    }

    async loadMpConfig(userId: string) {
        try {
            // Load ALL branches, pick the one with a token (or first one)
            const { data: branches } = await this.auth.client
                .from('branches')
                .select('id, enable_mp_payments, mp_access_token')
                .eq('user_id', userId);
                
            if (branches && branches.length > 0) {
                // Find branch with token, fallback to first
                const withToken = branches.find((b: any) => b.mp_access_token);
                const branch = withToken || branches[0];
                this.businessUserId = userId;
                this.businessId = branch.id;
                
                const enabled = branches.some((b: any) => b.enable_mp_payments);
                const token = (withToken?.mp_access_token) || '';
                
                this.ngZone.run(() => {
                    this.enableMpPayments = enabled;
                    this.mpAccessToken = token;
                    this.cdr.detectChanges();
                });
            }

            // Subscribe to real-time changes from the DB (mobile or other tabs)
            if (this.mpRealtimeChannel) {
                this.auth.client.removeChannel(this.mpRealtimeChannel);
            }
            this.mpRealtimeChannel = this.auth.client
                .channel(`mp-sync-${userId}`)
                .on('postgres_changes', {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'branches',
                    filter: `user_id=eq.${userId}`
                }, (payload: any) => {
                    const updated = payload.new;
                    if (updated) {
                        this.ngZone.run(() => {
                            if (updated.mp_access_token !== undefined) {
                                this.mpAccessToken = updated.mp_access_token || '';
                            }
                            if (updated.enable_mp_payments !== undefined) {
                                this.enableMpPayments = !!updated.enable_mp_payments;
                            }
                            this.cdr.detectChanges();
                        });
                    }
                })
                .subscribe();
        } catch(e) {
            console.error('Error loading MP config', e);
        }
    }

    async saveMpConfig(showFeedback = true) {
        const user = (await this.auth.client.auth.getUser()).data.user;
        if (!user) {
            if (showFeedback) alert('Error: No hay sesión activa.');
            return;
        }
        
        this.isSavingMp = true;
        this.cdr.detectChanges();
        
        try {
            // Update ALL branches of this owner at once
            const { error } = await this.auth.client
                .from('branches')
                .update({ 
                    enable_mp_payments: this.enableMpPayments,
                    mp_access_token: this.mpAccessToken
                })
                .eq('user_id', user.id);
                
            if (error) throw error;
                
            setTimeout(() => {
                this.ngZone.run(() => {
                    this.isSavingMp = false;
                    this.cdr.detectChanges();
                    if (showFeedback) {
                        alert('¡Configuración de Mercado Pago guardada exitosamente en todas tus sucursales!');
                    }
                });
            }, 500);
        } catch(e: any) {
            console.error('Error saving MP config', e);
            this.isSavingMp = false;
            this.cdr.detectChanges();
            if (showFeedback) {
                alert('Ocurrió un error al guardar: ' + (e?.message || 'Error desconocido'));
            }
        }
    }

    async signOut() {
        sessionStorage.removeItem('splash_shown');
        await this.auth.signOut();
        this.router.navigate(['/login']);
    }
}
