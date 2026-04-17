import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';

// --- Shared Styles ---
const sharedStyles = `
  .page-container { padding: 20px; background: #fff; height: 100%; overflow-y: auto; display: flex; flex-direction: column; position: relative; }
  .page-header { margin-bottom: 24px; display: flex; align-items: center; justify-content: space-between; position: relative; }
  .back-btn { background: none; border: none; cursor: pointer; color: #333; padding: 0; display: flex; align-items: center; font-size: 24px; }
  .page-title { font-size: 20px; font-weight: bold; color: #333; margin: 0; flex: 1; margin-left: 16px; }
  .action-btn { background: none; border: none; cursor: pointer; color: #333; }
  
  .section-title { font-size: 16px; font-weight: bold; color: #000; margin-bottom: 16px; margin-top: 24px; }
  
  .input-group { margin-bottom: 20px; position: relative; }
  .input-label { position: absolute; top: -10px; left: 12px; background: white; padding: 0 4px; color: #666; font-size: 12px; }
  .input-box { 
      display: flex; align-items: center; 
      border: 1px solid #ccc; border-radius: 8px; padding: 12px; 
      background: white;
  }
  .input-icon { margin-right: 12px; color: #555; font-size: 20px; }
  .input-field { border: none; outline: none; width: 100%; font-size: 16px; color: #333; background: transparent; }
  
  .primary-btn { 
      width: 100%; padding: 16px; background: #5e35b1; color: white; 
      border: none; border-radius: 30px; font-size: 16px; font-weight: bold; cursor: pointer; 
      box-shadow: 0 4px 6px rgba(94, 53, 177, 0.2); margin-top: auto; margin-bottom: 20px;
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
                 <div class="camera-badge">
                    <span class="material-icons">camera_alt</span>
                 </div>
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
                    <input type="email" [(ngModel)]="email" class="input-field" disabled style="background: #f5f5f5; color: #666;">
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
        background: #5e35b1; color: white; width: 32px; height: 32px; 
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
    }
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
          business_name: this.businessName
        }
      });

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
                   <span class="material-icons" [style.transform]="item.expanded ? 'rotate(180deg)' : 'rotate(0deg)'" style="transition: transform 0.2s; color: #5e35b1;">keyboard_arrow_down</span>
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
     .page-container { background: #fdfafc; } 
     .page-header { justify-content: flex-start; } /* Left align header content */
     .page-title { text-align: left; flex: unset; margin-left: 16px; } /* Override shared style */
     
     .subtitle { margin: 0 0 24px 0; font-size: 22px; font-weight: bold; color: #333; }
     .section-label { color: #888; font-size: 16px; margin-bottom: 12px; font-weight: 500; }
     
     .contact-card { 
         background: white; 
         border-radius: 12px; 
         overflow: hidden; 
         box-shadow: 0 1px 2px rgba(0,0,0,0.05); 
         border: 1px solid #f0f0f0; 
         margin-bottom: 24px;
         display: flex;          /* Force flex layout */
         flex-direction: column; /* Ensure vertical stacking */
     }
     
     .contact-item { padding: 16px; display: flex; align-items: center; cursor: pointer; transition: background 0.1s; flex-shrink: 0; }
     .contact-item:active { background: #f9f9f9; }
     .separator { height: 1px; background: #eee; margin-left: 72px; width: calc(100% - 72px); flex-shrink: 0; } /* Indented separator like mobile */
     
     .icon-box { width: 40px; height: 40px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: white; margin-right: 16px; }
     .icon-box.green { background: #4caf50; }
     .icon-box.blue { background: #2196f3; }
     
     .contact-title { font-weight: 500; color: #333; font-size: 16px; margin-bottom: 4px; }
     .contact-desc { color: #666; font-size: 14px; }
     .arrow { margin-left: auto; color: #ccc; }
     
     .faq-list { display: flex; flex-direction: column; gap: 12px; }
     .faq-item { background: white; border-radius: 12px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); border: 1px solid #f0f0f0; overflow: hidden; }
     
     .faq-header { padding: 16px; display: flex; justify-content: space-between; align-items: center; font-weight: 500; cursor: pointer; color: #333; font-size: 16px; }
     .faq-body { padding: 0 16px 16px; color: #666; font-size: 14px; line-height: 1.5; }
     
     .footer-logo { margin-top: 40px; display: flex; flex-direction: column; align-items: center; padding-bottom: 40px; }
     .app-logo { width: 64px; height: 64px; border-radius: 16px; margin-bottom: 16px; }
     .app-name { margin: 0; font-weight: bold; font-size: 16px; color: #333; }
     .app-version { margin: 4px 0 0; color: #999; font-size: 12px; }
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
