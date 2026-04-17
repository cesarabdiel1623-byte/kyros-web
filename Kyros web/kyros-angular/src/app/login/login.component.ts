import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../auth.service';
import { Router } from '@angular/router';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './login.component.html',
    styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {
    isLoading = false;
    email = '';
    password = '';

    constructor(private authService: AuthService, private router: Router) { }

    ngOnInit() {
        // Asegurar que el login siempre inicie en modo claro
        document.body.classList.remove('dark-mode');
        document.documentElement.classList.remove('dark-mode');
    }

    async onForgotPassword() {
        if (!this.email) {
            alert('Por favor ingresa tu correo electrónico para recuperar la contraseña');
            return;
        }
        this.isLoading = true;
        try {
            const { error } = await this.authService.resetPassword(this.email);
            if (error) throw error;
            alert('Se ha enviado un correo de recuperación a ' + this.email);
        } catch (e: any) {
            alert('Error: ' + e.message);
        } finally {
            this.isLoading = false;
        }
    }

    goToRegister() {
        this.router.navigate(['/register']);
    }

    async onSignIn() {
        if (!this.email || !this.password) {
            alert('Por favor ingresa email y contraseña');
            return;
        }
        this.isLoading = true;
        try {
            const { data, error } = await this.authService.signInWithPassword(this.email, this.password);
            if (error) throw error;

            if (data.session && data.user) {
                // Detectar rol: buscar perfil en user_profiles
                const { data: profile } = await this.authService.client
                    .from('user_profiles')
                    .select('rol, branch_id, owner_id')
                    .eq('id', data.user.id)
                    .maybeSingle();

                if (profile?.rol === 'sucursal') {
                    // Es una sucursal — guardar contexto restringido
                    localStorage.setItem('userRole', 'sucursal');
                    localStorage.setItem('branchId', profile.branch_id || '');
                    localStorage.setItem('ownerId', profile.owner_id || '');
                } else {
                    // Es un dueño — limpiar cualquier restricción anterior
                    localStorage.setItem('userRole', 'dueno');
                    localStorage.removeItem('branchId');
                    localStorage.removeItem('ownerId');
                }

                // Ambos van al splash normalmente
                sessionStorage.removeItem('splash_shown');
                this.router.navigate(['/splash']);
            }
        } catch (error: any) {
            console.error('Login error:', error);
            alert('Error al iniciar sesión: ' + (error.message || error));
        } finally {
            this.isLoading = false;
        }
    }

    async onGoogleSignIn() {
        this.isLoading = true;
        try {
            const { error } = await this.authService.signInWithGoogle();
            if (error) throw error;
            // La redirección de OAuth activará SIGNED_IN en AuthService
        } catch (error) {
            console.error('Google Sign-In error:', error);
            alert('Error iniciando sesión con Google.');
            this.isLoading = false;
        }
    }
}
