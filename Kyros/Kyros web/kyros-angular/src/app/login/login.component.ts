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
        // Verificar si ya existe una sesión activa (ej. al volver del redirect de Google)
        this.authService.currentUser$.subscribe(user => {
            if (user) {
                this.router.navigate(['/splash']);
            }
        });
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

            // Si el login es exitoso, ir al Splash (igual que Flutter)
            if (data.session) {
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
            // La redirección ocurre externamente hacia Supabase -> App
        } catch (error) {
            console.error('Google Sign-In error:', error);
            alert('Error iniciando sesión con Google.');
            this.isLoading = false;
        }
    }
}
