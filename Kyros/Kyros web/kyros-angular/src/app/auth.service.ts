import { Injectable, NgZone } from '@angular/core';
import { createClient, SupabaseClient, User, Session } from '@supabase/supabase-js';
import { BehaviorSubject, Observable } from 'rxjs';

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

    constructor(private ngZone: NgZone) {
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
                } else {
                    this._currentUser.next(null);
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
        return this.supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                // Hardcodeamos localhost para coincidir exactamente con la whitelist de Supabase
                // y prevenir la redirección a Netlify.
                redirectTo: 'http://localhost:4200',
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
            redirectTo: 'http://localhost:4200/profile/settings', // O una pantalla de cambio de password
        });
    }

    get client() {
        return this.supabase;
    }
}
