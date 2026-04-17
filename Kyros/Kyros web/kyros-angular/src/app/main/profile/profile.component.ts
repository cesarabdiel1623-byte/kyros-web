import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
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
         <h2 class="user-name">{{profile.full_name || 'Usuario'}}</h2>
         <p class="user-email">{{profile.email}}</p>
         
         <div class="business-badge">
            {{profile.business_name}}
         </div>
      </div>
      
      <div class="menu-list">
          <div class="menu-item" (click)="navigate('settings')">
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
      </div>
      
      <div class="spacer"></div>
      
      <button class="logout-btn" (click)="signOut()">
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
        background: #f3e5f5; color: #673AB7; padding: 8px 16px; 
        border-radius: 20px; font-weight: bold; font-size: 14px;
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
        width: 40px; height: 40px; background: #ede7f6; border-radius: 50%; 
        display: flex; align-items: center; justify-content: center; color: #5e35b1; margin-right: 16px;
    }
    
    .text-content { flex: 1; }
    .text-content h3 { margin: 0 0 2px; font-size: 16px; font-weight: 600; color: #333; }
    .text-content p { margin: 0; color: #888; font-size: 12px; }
    .arrow { color: #ccc; }
    
    .spacer { flex: 1; }
    
    .logout-btn { 
        width: 100%; max-width: 400px; padding: 16px; 
        background: white; border: 1px solid #ffcdd2; color: #c62828; 
        border-radius: 30px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
        margin-bottom: 24px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);
    }
  `]
})
export class ProfileComponent implements OnInit {
    profile: any = {
        email: '',
        full_name: '', // Initialize empty to allow fallback to 'Usuario'
        avatar_url: null,
        business_name: 'Barbería Kyros'
    };

    constructor(
        private auth: AuthService,
        private router: Router,
        private ngZone: NgZone,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit() {
        // Subscribe to auth state updates
        this.auth.currentUser$.subscribe(user => {
            this.updateProfile(user);
        });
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

    async signOut() {
        await this.auth.signOut();
        this.router.navigate(['/login']);
    }
}
