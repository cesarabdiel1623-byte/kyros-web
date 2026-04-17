import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from './auth.service';
import { map, take, filter, switchMap } from 'rxjs/operators';
import { of } from 'rxjs';

interface SubscriptionStatus {
    is_valid: boolean;
    status: string;
    current_period_end: string | null;
    server_now: string;
}

/**
 * Redirige a /login si no hay usuario autenticado.
 */
export const authGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return authService.initialized$.pipe(
        filter(initialized => initialized),
        switchMap(() => authService.currentUser$),
        take(1),
        map(user => {
            if (user) {
                return true;
            }
            return router.createUrlTree(['/login']);
        })
    );
};

/**
 * Redirige a /login si no hay usuario autenticado.
 * Redirige a /onboarding si el usuario no tiene suscripción activa.
 * Igual que la lógica del VideoSplash en móvil.
 */
export const subscriptionGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return authService.initialized$.pipe(
        filter(initialized => initialized),
        switchMap(() => authService.currentUser$),
        take(1),
        switchMap(async user => {
            if (!user) {
                return router.createUrlTree(['/login']);
            }

            // Usuarios de sucursal siempre tienen acceso
            const userRole = localStorage.getItem('userRole');
            if (userRole === 'sucursal') {
                return true;
            }

            // Verificar perfil de sucursal en DB si no hay caché
            try {
                const { data: profile } = await authService.client
                    .from('user_profiles')
                    .select('rol')
                    .eq('id', user.id)
                    .maybeSingle();

                if (profile?.rol === 'sucursal') {
                    return true;
                }
            } catch (e) { /* sigue verificando suscripción */ }

            // Verificar suscripción activa del dueño usando hora del SERVIDOR
            try {
                const { data, error } = await authService.client
                    .rpc('check_subscription_valid', { p_user_id: user.id })
                    .maybeSingle<SubscriptionStatus>();

                if (error) throw error;

                if (data?.is_valid === true) {
                    return true;
                }
                return router.createUrlTree(['/onboarding']);
            } catch (e) {
                return router.createUrlTree(['/onboarding']);
            }
        })
    );
};

/**
 * Redirige a /main si YA hay un usuario autenticado (para ocultar Login, Setup, Landing).
 */
export const guestGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return authService.initialized$.pipe(
        filter(initialized => initialized),
        switchMap(() => authService.currentUser$),
        take(1),
        switchMap(async user => {
            if (user) {
                // El usuario ya está logueado -> llevarlo al lugar correcto según suscripción
                await authService.redirectUserBySubscription();
                return false; // Bloquear el acceso a la ruta 'guest'
            }
            return true;
        })
    );
};
