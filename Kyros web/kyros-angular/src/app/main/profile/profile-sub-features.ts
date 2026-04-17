import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';

// --- Shared Styles ---
const sharedStyles = `
  .page-container {
    padding: 28px 32px;
    background: #f5f6fa;
    min-height: 100vh;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    position: relative;
    box-sizing: border-box;
  }
  .page-header {
    margin-bottom: 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: relative;
  }
  .back-btn {
    width: 38px; height: 38px;
    background: white;
    border: 1px solid #e8e8e8;
    border-radius: 12px;
    cursor: pointer;
    color: #333;
    padding: 0;
    display: flex; align-items: center; justify-content: center;
    font-size: 24px;
    transition: all 0.15s;
  }
  .back-btn:hover { background: #f0f0f0; }
  .page-title {
    font-size: 18px;
    font-weight: 800;
    color: #222;
    margin: 0;
    flex: 1;
    margin-left: 16px;
  }
  .action-btn { background: none; border: none; cursor: pointer; color: #333; }

  .section-title {
    font-size: 15px;
    font-weight: 700;
    color: #222;
    margin-bottom: 14px;
    margin-top: 24px;
  }

  .input-group { margin-bottom: 18px; position: relative; }
  .input-label {
    position: absolute;
    top: -10px;
    left: 16px;
    background: white;
    padding: 0 6px;
    color: #1976D2;
    font-size: 12px;
    font-weight: 600;
    z-index: 1;
  }
  .input-box {
    display: flex;
    align-items: center;
    border: 1px solid #e8e8e8;
    border-radius: 12px;
    padding: 12px 16px;
    background: white;
    transition: all 0.2s;
    box-shadow: 0 1px 4px rgba(0,0,0,0.03);
  }
  .input-box:focus-within {
    border-color: #1976D2;
    box-shadow: 0 0 0 3px rgba(25, 118, 210, 0.1);
  }
  .input-icon { margin-right: 12px; color: #999; font-size: 20px; }
  .input-field {
    border: none;
    outline: none;
    width: 100%;
    font-size: 15px;
    color: #333;
    background: transparent;
    font-family: inherit;
  }

  .primary-btn {
    width: 100%;
    padding: 16px;
    background: linear-gradient(135deg, #1976D2, #42a5f5);
    color: white;
    border: none;
    border-radius: 14px;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 4px 15px rgba(25, 118, 210, 0.3);
    margin-top: auto;
    margin-bottom: 20px;
    transition: all 0.2s;
  }
  .primary-btn:hover {
    box-shadow: 0 6px 20px rgba(25, 118, 210, 0.5);
    transform: translateY(-1px);
  }

  /* --- DARK MODE OVERRIDES --- */
  :host-context(.dark-mode) .page-container {
    background: #151514 !important;
  }
  :host-context(.dark-mode) .back-btn {
    background: #222220 !important;
    border-color: #2a2a28 !important;
    color: #f0f0ee !important;
  }
  :host-context(.dark-mode) .back-btn:hover {
    background: #2a2a28 !important;
  }
  :host-context(.dark-mode) .page-title {
    color: #f0f0ee !important;
  }
  :host-context(.dark-mode) .section-title {
    color: #f0f0ee !important;
  }
  :host-context(.dark-mode) .input-label {
    background: #1e1e1c !important;
    color: #60a5fa !important;
  }
  :host-context(.dark-mode) .input-box {
    background: #222220 !important;
    border-color: #3a3a38 !important;
    box-shadow: 0 1px 4px rgba(0,0,0,0.2) !important;
  }
  :host-context(.dark-mode) .input-field {
    color: #e8e8e6 !important;
  }
  :host-context(.dark-mode) .input-icon {
    color: #666664 !important;
  }
`;

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
       <header class="page-header">
         <div style="display:flex; align-items:center;">
             <button class="back-btn" (click)="goBack()">
                <span class="material-icons">arrow_back</span>
             </button>
             <h2 class="page-title">Configuración de Cuenta</h2>
         </div>
       </header>
       
       <div class="settings-content-wrapper">
           <div class="profile-avatar-section">
              <div class="avatar-circle">
                 <img [src]="avatarUrl || 'assets/default-avatar.png'" class="avatar-img" (error)="onImgError($event)">
                 <div class="camera-badge" (click)="triggerAvatarUpload()">
                    <span class="material-icons">camera_alt</span>
                 </div>
                 <input type="file" #avatarInput style="display:none" accept="image/*" (change)="onAvatarSelected($event)">
              </div>
           </div>
    
           <div class="form-content">
              <h3 class="section-title">Información del Negocio</h3>
              <div class="input-group">
                 <label class="input-label">Nombre del Negocio</label>
                 <div class="input-box">
                    <span class="material-icons input-icon">store</span>
                    <input type="text" [(ngModel)]="businessName" class="input-field">
                 </div>
              </div>
    
              <h3 class="section-title">Información Personal</h3>
              <div class="input-group">
                 <label class="input-label">Nombre Completo</label>
                 <div class="input-box">
                    <span class="material-icons input-icon">person</span>
                    <input type="text" [(ngModel)]="fullName" class="input-field">
                 </div>
              </div>
              <div class="input-group">
                 <label class="input-label">Correo Electrónico</label>
                 <div class="input-box">
                    <span class="material-icons input-icon">email</span>
                    <input type="email" [(ngModel)]="email" class="input-field email-disabled-field" disabled>
                 </div>
              </div>
              <div class="input-group">
                 <label class="input-label">Teléfono</label>
                 <div class="input-box">
                    <span class="material-icons input-icon">call</span>
                    <input type="tel" [(ngModel)]="phone" class="input-field">
                 </div>
              </div>
           </div>
           
           <button class="primary-btn" (click)="save()">Guardar Cambios</button>
       </div>
    </div>
  `,
  styles: [sharedStyles, `
    .profile-avatar-section { display: flex; justify-content: center; margin-bottom: 24px; }
    .avatar-circle { position: relative; width: 100px; height: 100px; }
    .avatar-img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 1px solid #ddd; }
    .camera-badge { 
        position: absolute; bottom: 0; right: 0; 
        background: #1976D2; color: white; width: 32px; height: 32px; 
        border-radius: 50%; display: flex; align-items: center; justify-content: center; 
        border: 2px solid white; cursor: pointer;
    }
    .camera-badge .material-icons { font-size: 16px; }

    /* Responsive adjustments */
    .settings-content-wrapper {
        display: flex;
        flex-direction: column;
        flex: 1;
    }

    @media (min-width: 768px) {
        .page-container {
            align-items: center; /* Center horizontally */
            padding-top: 40px;
        }
        
        .page-header {
            width: 100%;
            max-width: 600px; /* Constrain header too */
            margin-bottom: 30px;
        }

        .settings-content-wrapper {
            width: 100%;
            max-width: 600px;
            background: white;
            /* Optional: Add card look on desktop */
            /* padding: 30px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid #f0f0f0; */
        }
        
        .primary-btn {
            width: auto;
            min-width: 200px;
            align-self: center; /* Center button */
            margin-top: 40px;
        }

        /* Dark mode tweaks for desktop settings card */
        :host-context(.dark-mode) .settings-content-wrapper {
            background: #151514 !important;
            border-color: transparent !important;
            box-shadow: none !important;
        }
    }

    /* Email disabled field - visible in both light and dark mode */
    .email-disabled-field { color: #555 !important; opacity: 1 !important; }

    /* Dark mode avatar and inputs */
    :host-context(.dark-mode) .avatar-img { border-color: #2a2a28 !important; }
    :host-context(.dark-mode) .camera-badge { border-color: #151514 !important; }
    :host-context(.dark-mode) .email-disabled-field { color: #a0a09e !important; background: transparent !important; }
    :host-context(.dark-mode) input:disabled { color: #a0a09e !important; background: transparent !important; }
  `]
})
export class SettingsComponent implements OnInit {
  avatarUrl: string | null = null;
  businessName = 'Barbería Kyros';
  fullName = '';
  email = '';
  phone = '';

  constructor(
    private location: Location,
    private auth: AuthService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) { }

  async ngOnInit() {
    try {
      const { data } = await this.auth.client.auth.getUser();
      if (data.user) {
        const u = data.user;
        const meta = u.user_metadata || {};

        this.ngZone.run(() => {
          this.email = u.email || '';
          this.fullName = meta['full_name'] || meta['name'] || '';
          this.phone = meta['phone'] || '';
          this.businessName = meta['business_name'] || 'Barbería Kyros';

          let avatarUrl = meta['avatar_url'] || meta['picture'] || meta['photo_url'];
          if (avatarUrl) this.avatarUrl = avatarUrl;
          this.cdr.detectChanges();
        });

        // Async avatar recovery
        if (!this.avatarUrl) {
          try {
            const { data: files } = await this.auth.client.storage.from('avatars').list(u.id);
            if (files && files.length > 0) {
              const profileImg = files.find(f => f.name.startsWith('profile.')) || files[0];
              if (profileImg) {
                const { data: publicUrlData } = this.auth.client.storage
                  .from('avatars')
                  .getPublicUrl(`${u.id}/${profileImg.name}`);

                const recoveredUrl = publicUrlData.publicUrl;

                await this.auth.client.auth.updateUser({
                  data: { avatar_url: recoveredUrl }
                });

                this.ngZone.run(() => {
                  this.avatarUrl = recoveredUrl;
                  this.cdr.detectChanges();
                });
              }
            }
          } catch (e) {
            console.error('Error finding avatar', e);
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  goBack() {
    this.location.back();
  }

  onImgError(event: any) {
    if (this.fullName) {
      event.target.src = 'https://ui-avatars.com/api/?name=' + this.fullName + '&background=random';
    } else {
      event.target.src = 'assets/default-avatar.png';
    }
  }

  async save() {
    try {
      const { error } = await this.auth.client.auth.updateUser({
        data: {
          full_name: this.fullName,
          phone: this.phone,
          business_name: this.businessName,
          name: this.fullName
        }
      });

      if (!error) {
        // Force refresh session to immediately propagate new metadata across all components
        await this.auth.client.auth.refreshSession();
      }

      this.ngZone.run(() => {
        if (error) {
          alert('Error: ' + error.message);
        } else {
          alert('Cambios guardados');
        }
      });
    } catch (e: any) {
      this.ngZone.run(() => alert('Error: ' + e.message));
    }
  }

  triggerAvatarUpload() {
     const fileInput = document.querySelector('.profile-avatar-section input[type="file"]') as HTMLElement;
     if (fileInput) fileInput.click();
  }

  async onAvatarSelected(event: any) {
      const file = event.target.files[0];
      if (!file) return;

      try {
          const user = (await this.auth.client.auth.getUser()).data.user;
          if (!user) return;
          
          this.ngZone.run(() => {
              this.avatarUrl = 'https://ui-avatars.com/api/?name=Cargando&background=ccc'; // Temp load state
              this.cdr.detectChanges();
          });

          const ext = file.name.split('.').pop() || 'png';
          const fileName = `${user.id}/profile.${Date.now()}.${ext}`;

          const { data, error } = await this.auth.client.storage
              .from('avatars')
              .upload(fileName, file, { upsert: true });

          if (error) throw error;

          const { data: publicUrlData } = this.auth.client.storage
              .from('avatars')
              .getPublicUrl(fileName);

          const newAvatarUrl = publicUrlData.publicUrl;

          const { error: updateError } = await this.auth.client.auth.updateUser({
              data: { avatar_url: newAvatarUrl, picture: newAvatarUrl }
          });

          if (updateError) throw updateError;

          // Force session refresh to propagate new photo globally
          await this.auth.client.auth.refreshSession();

          this.ngZone.run(() => {
              this.avatarUrl = newAvatarUrl;
              this.cdr.detectChanges();
              alert('Foto de perfil actualizada correctamente.');
          });
      } catch (e: any) {
          console.error(e);
          this.ngZone.run(() => {
              alert('Error al subir la imagen: ' + e.message);
          });
      }
      
      event.target.value = '';
  }
}

@Component({
  selector: 'app-help',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
       <header class="page-header">
          <div style="display:flex; align-items:center;">
             <button class="back-btn" (click)="goBack()">
                <span class="material-icons">arrow_back</span>
             </button>
             <h2 class="page-title">Ayuda y Soporte</h2>
          </div>
       </header>
       
       <h3 class="subtitle">¿Cómo podemos ayudarte?</h3>
       
       <h4 class="section-label">Contáctanos</h4>
       
       <div class="contact-card">
           <div class="contact-item" (click)="openLink('whatsapp')">
               <div class="icon-box green"><span class="material-icons">chat</span></div>
               <div class="text-content">
                  <div class="contact-title">Soporte por WhatsApp</div>
                  <div class="contact-desc">Respuesta rápida</div>
               </div>
               <span class="material-icons arrow">chevron_right</span>
           </div>
           <div class="separator"></div>
           <div class="contact-item" (click)="openLink('email')">
               <div class="icon-box blue"><span class="material-icons">email</span></div>
               <div class="text-content">
                  <div class="contact-title">Enviar un Correo</div>
                  <div class="contact-desc">soporte&#64;kyros.app</div>
               </div>
               <span class="material-icons arrow">chevron_right</span>
           </div>
       </div>
       
       <h4 class="section-label">Preguntas Frecuentes</h4>
       
       <div class="faq-list">
           <div class="faq-item" *ngFor="let item of faqs" (click)="toggleFaq(item)">
               <div class="faq-header">
                   <span>{{item.question}}</span>
                   <span class="material-icons" [style.transform]="item.expanded ? 'rotate(180deg)' : 'rotate(0deg)'" style="transition: transform 0.2s; color: #1976D2;">keyboard_arrow_down</span>
               </div>
               <div class="faq-body" *ngIf="item.expanded">
                   {{item.answer}}
               </div>
           </div>
       </div>

       <div class="footer-logo">
           <img src="assets/logo_mobile.png" class="app-logo">
           <h3 class="app-name">Kyros App</h3>
           <p class="app-version">Versión 1.0.0</p>
       </div>
    </div>
  `,
  styles: [sharedStyles, `
     .page-header { justify-content: flex-start; }
     .page-title { text-align: left; flex: unset; margin-left: 16px; }
     
     .subtitle { margin: 0 0 28px 0; font-size: 20px; font-weight: 800; color: #222; }
     .section-label { color: #999; font-size: 13px; margin-bottom: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
     
     .contact-card { 
         background: white; 
         border-radius: 16px; 
         overflow: hidden; 
         box-shadow: 0 2px 8px rgba(0,0,0,0.04); 
         border: 1px solid #f0f0f0; 
         margin-bottom: 28px;
         display: flex;
         flex-direction: column;
     }
     
     .contact-item {
       padding: 16px 20px;
       display: flex;
       align-items: center;
       cursor: pointer;
       transition: background 0.15s;
       flex-shrink: 0;
     }
     .contact-item:hover { background: #f9fafb; }
     .separator { height: 1px; background: #f0f0f0; margin-left: 72px; width: calc(100% - 72px); flex-shrink: 0; }
     
     .icon-box {
       width: 42px; height: 42px;
       border-radius: 12px;
       display: flex; align-items: center; justify-content: center;
       color: white;
       margin-right: 16px;
     }
     .icon-box .material-icons { font-size: 22px; color: white !important; }
     .icon-box.green { background: linear-gradient(135deg, #43a047, #66bb6a) !important; }
     .icon-box.blue { background: linear-gradient(135deg, #1976D2, #42a5f5) !important; }
     
     .contact-title { font-weight: 700; color: #222; font-size: 15px; margin-bottom: 2px; }
     .contact-desc { color: #999; font-size: 13px; }
     .arrow { margin-left: auto; color: #ddd; }
     
     .faq-list { display: flex; flex-direction: column; gap: 10px; }
     .faq-item {
       background: white;
       border-radius: 14px;
       box-shadow: 0 2px 8px rgba(0,0,0,0.04);
       border: 1px solid #f0f0f0;
       overflow: hidden;
       transition: box-shadow 0.15s;
     }
     .faq-item:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
     
     .faq-header {
       padding: 16px 20px;
       display: flex;
       justify-content: space-between;
       align-items: center;
       font-weight: 600;
       cursor: pointer;
       color: #222;
       font-size: 15px;
     }
     .faq-body {
       padding: 0 20px 16px;
       color: #888;
       font-size: 14px;
       line-height: 1.6;
     }
     
     .footer-logo {
       margin-top: 48px;
       display: flex;
       flex-direction: column;
       align-items: center;
       padding-bottom: 40px;
     }
     .app-logo { width: 56px; height: 56px; border-radius: 16px; margin-bottom: 12px; }
     .app-name { margin: 0; font-weight: 800; font-size: 15px; color: #222; }
     .app-version { margin: 4px 0 0; color: #bbb; font-size: 12px; }

      /* --- DARK MODE OVERRIDES --- */
      :host-context(.dark-mode) .subtitle { color: #f0f0ee !important; }
      :host-context(.dark-mode) .section-label { color: #666664 !important; }
      :host-context(.dark-mode) .contact-card { 
          background: #1e1e1c !important; 
          border-color: #2a2a28 !important; 
          box-shadow: 0 2px 8px rgba(0,0,0,0.4) !important; 
      }
      :host-context(.dark-mode) .contact-item:hover { background: #222220 !important; }
      :host-context(.dark-mode) .separator { background: #2a2a28 !important; }
      :host-context(.dark-mode) .contact-title { color: #f0f0ee !important; }
      :host-context(.dark-mode) .contact-desc { color: #888886 !important; }
      :host-context(.dark-mode) .arrow { color: #3a3a38 !important; }
      
      :host-context(.dark-mode) .faq-item {
          background: #1e1e1c !important;
          border-color: #2a2a28 !important;
          box-shadow: 0 2px 8px rgba(0,0,0,0.4) !important;
      }
      :host-context(.dark-mode) .faq-header { color: #f0f0ee !important; }
      :host-context(.dark-mode) .faq-body { color: #a0a09e !important; }
      :host-context(.dark-mode) .app-name { color: #f0f0ee !important; }
      :host-context(.dark-mode) .app-version { color: #666664 !important; }
  `]
})
export class HelpComponent {
  faqs = [
    {
      question: '¿Cómo cambio mi contraseña?',
      answer: 'Por seguridad, actualmente debes cerrar sesión y usar la opción "¿Olvidaste tu contraseña?" en la pantalla de inicio.',
      expanded: false
    },
    {
      question: '¿Cómo agrego un empleado?',
      answer: 'Ve a la sección "Gestión" en el menú inferior, selecciona "Empleados" y toca el botón "+" en la esquina superior derecha.',
      expanded: false
    },
    {
      question: '¿Puedo tener múltiples sucursales?',
      answer: 'Sí, desde la sección "Gestión" > "Sucursales" puedes administrar todas tus ubicaciones.',
      expanded: false
    }
  ];

  constructor(private location: Location) { }

  goBack() {
    this.location.back();
  }

  toggleFaq(item: any) {
    item.expanded = !item.expanded;
  }

  openLink(type: string) {
    if (type === 'whatsapp') {
      window.open('https://wa.me/529996179845', '_blank');
    } else {
      // Use window.location.href for mailto to avoid popup blocking and ensure default client opens
      window.location.href = 'mailto:soporte@kyros.app';
    }
  }
}
