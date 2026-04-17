import { Component, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
    selector: 'app-register',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="register-container">
       
       <!-- Header -->
       <header class="navbar">
           <button class="icon-btn" (click)="goBack()">
              <span class="material-icons">arrow_back</span>
           </button>
           <h1 class="nav-title">Crear Cuenta</h1>
           <div class="placeholder"></div>
       </header>

       <div class="scroll-content">
          <div class="content-limit">
            <!-- Avatar Section -->
            <div class="avatar-section">
                <div class="avatar-container" (click)="fileInput.click()">
                    <!-- Main Circle -->
                    <div class="main-circle">
                        <!-- State 1: No Image (Placeholder) -->
                        <div class="placeholder-content" *ngIf="!avatarPreview">
                            <span class="material-icons camera-icon">photo_camera</span>
                            <span class="upload-text">Subir Foto</span>
                        </div>

                        <!-- State 2: Image Preview -->
                        <img *ngIf="avatarPreview" [src]="avatarPreview" class="avatar-img">
                    </div>
                    
                    <!-- Floating Edit Button (Overlapping) -->
                    <div class="edit-fab">
                        <span class="material-icons">edit</span>
                    </div>
                </div>
                
                <!-- Helper Text below -->
                <p class="helper-text">Toca para agregar foto</p>
                
                <input #fileInput type="file" (change)="onFileSelected($event)" accept="image/*" hidden>
            </div>

            <!-- Form Fields -->
            <div class="form-section">
                <div class="input-group">
                    <span class="material-icons input-icon">person</span>
                    <input type="text" placeholder="Nombre Completo" [(ngModel)]="fullName" class="text-input">
                </div>

                <div class="input-group">
                    <span class="material-icons input-icon">email</span>
                    <input type="email" placeholder="Email" [(ngModel)]="email" class="text-input">
                </div>

                <div class="input-group">
                    <span class="material-icons input-icon">lock</span>
                    <input type="password" placeholder="Contraseña" [(ngModel)]="password" class="text-input">
                </div>

                <button class="submit-btn" (click)="onRegister()" [disabled]="isLoading">
                    <span *ngIf="!isLoading">Registrarse</span>
                    <span *ngIf="isLoading" class="material-icons spin">autorenew</span>
                </button>
            </div>
          </div>
       </div>
    </div>
  `,
    styles: [`
    /* Layout */
    .register-container {
        display: flex; flex-direction: column; height: 100vh;
        background: #fdfafc; /* Matching light pink/white bg */
        font-family: 'Roboto', sans-serif;
    }

    /* Header */
    .navbar {
        display: flex; align-items: center; justify-content: space-between;
        padding: 16px 20px; background: transparent;
        flex-shrink: 0;
    }
    .nav-title {
        font-size: 22px; font-weight: 500; color: #222; margin: 0;
    }
    .icon-btn {
        background: none; border: none; padding: 0; cursor: pointer;
        display: flex; align-items: center; color: #222;
        width: 40px; height: 40px; justify-content: flex-start;
    }
    .icon-btn .material-icons { font-size: 28px; }
    .placeholder { width: 40px; }

    /* Content Area */
    .scroll-content {
        flex: 1; overflow-y: auto; padding: 20px;
        display: flex; flex-direction: column; align-items: center;
    }
    .content-limit {
        width: 100%; max-width: 380px; /* Constrain width for mobile look on desktop */
        display: flex; flex-direction: column; align-items: center;
    }

    /* Avatar Styles */
    .avatar-section {
        display: flex; flex-direction: column; align-items: center;
        margin-bottom: 30px; margin-top: 10px;
    }
    .avatar-container {
        position: relative; width: 130px; height: 130px;
        cursor: pointer;
    }
    .main-circle {
        width: 100%; height: 100%; border-radius: 50%;
        background: #eee; /* Light grey placeholder bg */
        border: 2px solid #1976D2; /* Purple border */
        display: flex; align-items: center; justify-content: center;
        overflow: hidden;
    }
    
    /* Inner Placeholder Logic */
    .placeholder-content {
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        opacity: 0.5;
    }
    .camera-icon { font-size: 42px; color: #555; margin-bottom: 2px; }
    .upload-text { font-size: 13px; color: #555; font-weight: 500; }

    .avatar-img { width: 100%; height: 100%; object-fit: cover; }

    /* Floating Edit Button */
    .edit-fab {
        position: absolute; bottom: 0; right: 0;
        width: 36px; height: 36px; background: #1976D2;
        border-radius: 50%; border: 3px solid #fdfafc; /* Match bg color for cutout effect */
        display: flex; align-items: center; justify-content: center;
        color: white; box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        transform: translate(0, 0); /* Perfectly aligns with corner */
    }
    .edit-fab .material-icons { font-size: 18px; }

    .helper-text {
        margin-top: 20px; color: #a0a0a0; font-size: 15px; font-weight: 400;
    }

    /* Form Styles */
    .form-section { width: 100%; }

    .input-group {
        display: flex; align-items: center;
        border: 1px solid #999; /* Darker grey border for distinct outline */
        border-radius: 6px; padding: 0 14px; margin-bottom: 20px;
        height: 54px; background: white;
    }
    .input-icon { color: #555; margin-right: 14px; font-size: 22px; }
    .text-input {
        border: none; outline: none; flex: 1; font-size: 16px; height: 100%; color: #222;
        background: transparent;
    }
    .text-input::placeholder { color: #666; font-weight: 400; }

    /* Submit Button */
    .submit-btn {
        width: 100%; height: 50px; margin-top: 10px;
        background: #e3f2fd; /* Light blue based on branding */
        color: #1976D2; font-weight: 600; font-size: 16px;
        border: none; border-radius: 25px; /* Pill shape */
        cursor: pointer; display: flex; align-items: center; justify-content: center;
        transition: background 0.2s;
    }
    .submit-btn:hover { background: #e3f2fd; }
    
    .spin { animation: spin 1s linear infinite; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

  `]
})
export class RegisterComponent implements OnInit {
    fullName = '';
    email = '';
    password = '';
    avatarFile: File | null = null;
    avatarPreview: string | null = null;
    isLoading = false;

    constructor(private auth: AuthService, private router: Router, private location: Location) { }

    ngOnInit() {
        // Asegurar que el registro siempre inicie en modo claro
        document.body.classList.remove('dark-mode');
        document.documentElement.classList.remove('dark-mode');
    }

    onFileSelected(event: any) {
        const file = event.target.files[0];
        if (file) {
            this.avatarFile = file;
            const reader = new FileReader();
            reader.onload = (e: any) => this.avatarPreview = e.target.result;
            reader.readAsDataURL(file);
        }
    }

    async onRegister() {
        if (!this.email || !this.password || !this.fullName) {
            alert('Por favor completa todos los campos');
            return;
        }

        this.isLoading = true;
        try {
            // 1. Sign Up
            const { data, error } = await this.auth.signUp(this.email, this.password, {
                full_name: this.fullName
            });

            if (error) throw error;

            if (data.user) {
                // 2. Upload Avatar if exists
                try {
                    if (this.avatarFile) {
                        const fileExt = this.avatarFile.name.split('.').pop();
                        const fileName = `profile.${Date.now()}.${fileExt}`;
                        const filePath = `${data.user.id}/${fileName}`;

                        const { error: uploadError } = await this.auth.client.storage
                            .from('avatars')
                            .upload(filePath, this.avatarFile);

                        if (uploadError) throw uploadError;

                        // Get Public URL
                        const { data: publicUrlData } = this.auth.client.storage
                            .from('avatars')
                            .getPublicUrl(filePath);

                        // Update User Metadata with Avatar URL
                        await this.auth.client.auth.updateUser({
                            data: { avatar_url: publicUrlData.publicUrl }
                        });
                    }
                } catch (uploadErr) {
                    console.error('Error uploading avatar:', uploadErr);
                }

                alert('Cuenta creada exitosamente. Inicia sesión con tus datos.');
                this.router.navigate(['/login']);
            }

        } catch (e: any) {
            alert('Error al registrarse: ' + e.message);
        } finally {
            this.isLoading = false;
        }
    }

    goBack() {
        this.location.back();
    }

    goToLogin() {
        this.router.navigate(['/login']);
    }
}
