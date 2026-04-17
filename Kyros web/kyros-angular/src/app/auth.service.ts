import { Injectable, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { createClient, SupabaseClient, User, Session } from '@supabase/supabase-js';
import { BehaviorSubject, Observable } from 'rxjs';

interface SubscriptionStatus {
    is_valid: boolean;
    status: string;
    current_period_end: string | null;
    server_now: string;
}

// Credenciales obtenidas del proyecto Flutter original (.env)
const SUPABASE_URL = 'https://wsnofgniiifuhqopqctm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indzbm9mZ25paWlmdWhxb3BxY3RtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3ODc1NjMsImV4cCI6MjA4MDM2MzU2M30.TUv4hBIizreks4H5VU3EGqQYnyYj7uXv7Se5doVbWqI';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private supabase: SupabaseClient;
    private _currentUser = new BehaviorSubject<User | null>(null);
    private _initialized = new BehaviorSubject<boolean>(false);

    constructor(private ngZone: NgZone, private router: Router) {
        this.supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        this.init();
    }

    async init() {
        // Inicializar estado del usuario
        const { data } = await this.supabase.auth.getUser();
        this.ngZone.run(() => {
            if (data.user) {
                this._currentUser.next(data.user);
            }
            this._initialized.next(true);
        });

        // Escuchar cambios de sesión (login, logout)
        this.supabase.auth.onAuthStateChange((event, session) => {
            console.log('Auth Event:', event);
            this.ngZone.run(() => {
                if (session?.user) {
                    this._currentUser.next(session.user);
                    if (event === 'SIGNED_IN') {
                        // Animación omitida por defecto en recargas; el componente de login navegará explícitamente a /splash
                        console.log('SIGNED_IN detected - ignoring automatic splash navigation');
                    }
                } else {
                    this._currentUser.next(null);
                    if (event === 'SIGNED_OUT') {
                        // Limpieza de modo oscuro al salir
                        document.body.classList.remove('dark-mode');
                        document.documentElement.classList.remove('dark-mode');
                        // Limpiar contexto de sucursal al cerrar sesión
                        localStorage.removeItem('userRole');
                        localStorage.removeItem('branchId');
                        localStorage.removeItem('ownerId');
                        this.router.navigate(['/landing']);
                    }
                }
            });
        });
    }

    get currentUser$(): Observable<User | null> {
        return this._currentUser.asObservable();
    }

    get initialized$(): Observable<boolean> {
        return this._initialized.asObservable();
    }

    // Login idéntico a Flutter: Email y Password
    async signInWithPassword(email: string, password: string) {
        return this.supabase.auth.signInWithPassword({
            email,
            password,
        });
    }

    async signInWithGoogle() {
        const callbackUrl = `${window.location.origin}/auth/callback`;
        return this.supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: callbackUrl,
            }
        });
    }

    async signOut() {
        return this.supabase.auth.signOut();
    }

    get session() {
        return this.supabase.auth.getSession();
    }

    get currentUserValue(): User | null {
        return this._currentUser.value;
    }

    async signUp(email: string, password: string, userData: any) {
        return this.supabase.auth.signUp({
            email,
            password,
            options: {
                data: userData
            }
        });
    }

    async resetPassword(email: string) {
        return this.supabase.auth.resetPasswordForEmail(email, {
            redirectTo: 'http://localhost:4200/profile/settings',
        });
    }

    get client() {
        return this.supabase;
    }

    /**
     * Decide si el usuario debe ir al tablero (con suscripción) o a elegir plan (sin suscripción).
     * Los usuarios de sucursal siempre van al tablero directamente — el dueño ya paga el plan.
     * @param useReplace Si es true, usa replaceUrl para limpiar el historial (ej. al salir del splash).
     */
    async redirectUserBySubscription(useReplace: boolean = false) {
        const user = this._currentUser.value;
        if (!user) {
            this.router.navigate(['/login'], { replaceUrl: useReplace });
            return;
        }

        // ✅ Si ya tenemos el rol en localStorage y es sucursal, ir directo al tablero
        const userRole = typeof window !== 'undefined' ? localStorage.getItem('userRole') : null;
        if (userRole === 'sucursal') {
            this.router.navigate(['/main'], { replaceUrl: useReplace });
            return;
        }

        // Si no hay rol en localStorage (ej. recarga de página), consultar user_profiles
        try {
            const { data: profile } = await this.supabase
                .from('user_profiles')
                .select('rol, branch_id, owner_id')
                .eq('id', user.id)
                .maybeSingle();

            if (profile?.rol === 'sucursal') {
                // Guardar contexto y redirigir
                localStorage.setItem('userRole', 'sucursal');
                localStorage.setItem('branchId', profile.branch_id || '');
                localStorage.setItem('ownerId', profile.owner_id || '');
                this.router.navigate(['/main'], { replaceUrl: useReplace });
                return;
            }
        } catch (e) {
            // No hay perfil especial — es dueño normal, continuar con suscripción
        }

        // Es un dueño: verificar suscripción con hora del SERVIDOR (inmune a manipulación de reloj del dispositivo)
        try {
            const { data, error } = await this.supabase
                .rpc('check_subscription_valid', { p_user_id: user.id })
                .maybeSingle<SubscriptionStatus>();

            if (error) throw error;

            console.log('[Auth] Subscription check:', data);

            if (data?.is_valid === true) {
                this.router.navigate(['/main'], { replaceUrl: useReplace });
            } else {
                this.router.navigate(['/onboarding'], { replaceUrl: useReplace });
            }
        } catch (e) {
            // No hay suscripción o error al buscarla -> ir a planes
            console.error('[Auth] Error checking subscription:', e);
            this.router.navigate(['/onboarding'], { replaceUrl: useReplace });
        }
    }
}
