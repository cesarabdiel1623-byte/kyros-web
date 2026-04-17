import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule, RouterLink, RouterLinkActive } from '@angular/router';
import { AiChatComponent } from './ai-chat/ai-chat.component';
@Component({
    selector: 'app-main-layout',
    standalone: true,
    imports: [CommonModule, RouterModule, RouterLink, RouterLinkActive, AiChatComponent],
    template: `
    <div class="main-viewport" [class.dark]="darkMode">
        <!-- Sidebar Navigation (Desktop Only) -->
        <nav class="sidebar">
            <div class="sidebar-header">
                <img [src]="darkMode ? 'kyros_full_logo_negro.png' : 'kyros_full_logo.jpg'"
                     alt="Kyros" class="sidebar-logo">
            </div>
            
            <div class="sidebar-links">
                <a routerLink="/main/calendar" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">calendar_today</span>
                    <span class="sidebar-label">Calendario</span>
                </a>
                
                <!-- Gestión: visible for all users -->
                <a routerLink="/main/management" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">store</span>
                    <span class="sidebar-label">Gestión</span>
                </a>
                
                <a routerLink="/main/statistics" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">bar_chart</span>
                    <span class="sidebar-label">Estadísticas</span>
                </a>
                
                <!-- Perfil: hide for branch users -->
                <a *ngIf="!isBranchUser" routerLink="/main/profile" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">person</span>
                    <span class="sidebar-label">Perfil</span>
                </a>

                <!-- Branch profile link: shown instead of Perfil for branch users -->
                <a *ngIf="isBranchUser" routerLink="/main/profile" routerLinkActive="active" class="sidebar-item branch-nav-item">
                    <span class="material-icons sidebar-icon">store</span>
                    <span class="sidebar-label">Mi Sucursal</span>
                </a>

                <!-- Divider -->
                <div class="sidebar-divider"></div>

                <!-- Dark Mode Toggle -->
                <button class="dark-toggle-btn" (click)="toggleDarkMode()">
                    <span class="material-icons sidebar-icon">{{ darkMode ? 'light_mode' : 'dark_mode' }}</span>
                    <span class="sidebar-label">{{ darkMode ? 'Modo Claro' : 'Modo Oscuro' }}</span>
                </button>
            </div>
        </nav>

        <!-- Main Layout Container -->
        <div class="main-layout">
            <!-- Área principal de contenido -->
            <div class="content-container">
                <router-outlet></router-outlet>
            </div>

            <!-- Barra de Navegación Inferior (Móvil Only) -->
            <nav class="bottom-nav">
                <a routerLink="/main/calendar" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">calendar_today</span>
                    <span class="label">Calendario</span>
                </a>
                
                <!-- Gestión: visible for all users on mobile -->
                <a routerLink="/main/management" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">store</span>
                    <span class="label">Gestión</span>
                </a>
                
                <a routerLink="/main/statistics" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">bar_chart</span>
                    <span class="label">Stats</span>
                </a>
                
                <a *ngIf="!isBranchUser" routerLink="/main/profile" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">person</span>
                    <span class="label">Perfil</span>
                </a>

                <!-- Mi Sucursal: solo para usuarios de sucursal en móvil -->
                <a *ngIf="isBranchUser" routerLink="/main/profile" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">store</span>
                    <span class="label">Mi Sucursal</span>
                </a>

                <!-- Dark mode toggle mobile -->
                <button class="nav-item dark-toggle-mobile" (click)="toggleDarkMode()">
                    <span class="material-icons icon">{{ darkMode ? 'light_mode' : 'dark_mode' }}</span>
                    <span class="label">{{ darkMode ? 'Claro' : 'Oscuro' }}</span>
                </button>
            </nav>
            
            <!-- Global Floating Assistant -->
            <app-ai-chat></app-ai-chat>
        </div>
    </div>
  `,
    styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100vh;
      font-family: 'Roboto', sans-serif;
      overflow: hidden;
    }

    /* ====================== */
    /* LIGHT MODE (default)   */
    /* ====================== */
    .main-viewport {
        display: flex;
        width: 100%;
        height: 100%;
        background-color: #f5f5f5;
        transition: background-color 0.3s ease;
    }

    /* --- Sidebar --- */
    .sidebar {
        display: none;
        width: 240px;
        min-width: 240px;
        height: 100%;
        background: #ffffff;
        border-right: 1px solid #e0e0e0;
        flex-direction: column;
        z-index: 100;
        overflow: hidden;
        transition: background-color 0.3s ease, border-color 0.3s ease;
    }

    .sidebar-header {
        padding: 20px 20px 16px 20px;
        display: flex;
        align-items: center;
        border-bottom: 1px solid #f0f0f0;
        transition: border-color 0.3s ease;
    }

    .sidebar-logo {
        height: 54px;
        width: auto;
        max-width: 180px;
        border-radius: 8px;
        object-fit: contain;
        transition: opacity 0.3s ease;
    }

    .sidebar-links {
        flex: 1;
        padding: 12px 0;
        overflow-y: auto;
        scrollbar-width: none;
    }
    .sidebar-links::-webkit-scrollbar { display: none; }

    .sidebar-item {
        display: flex;
        align-items: center;
        padding: 11px 20px;
        color: #555555;
        text-decoration: none;
        transition: all 0.2s ease;
        border-left: 3px solid transparent;
        font-weight: 500;
    }

    .sidebar-item:hover {
        background-color: #f5f5f5;
        color: #1a1a1a;
    }

    .sidebar-item.active {
        background-color: #e3f2fd;
        color: #1565C0;
        border-left-color: #1565C0;
    }

    .sidebar-icon { margin-right: 14px; font-size: 22px; }
    .sidebar-label { font-size: 14px; }

    /* Divider */
    .sidebar-divider {
        height: 1px;
        background-color: #eeeeee;
        margin: 8px 16px;
        transition: background-color 0.3s ease;
    }

    /* Branch badge shown when logged in as branch user */
    .branch-badge {
        display: flex;
        align-items: center;
        margin: 8px 16px;
        padding: 10px 14px;
        background: linear-gradient(135deg, #e3f2fd, #bbdefb);
        border-radius: 12px;
        color: #1565C0;
        font-size: 13px;
        font-weight: 700;
        border: 1px solid #90caf9;
    }

    /* Dark Toggle Button */
    .dark-toggle-btn {
        display: flex;
        align-items: center;
        width: 100%;
        padding: 11px 20px;
        background: none;
        border: none;
        border-left: 3px solid transparent;
        cursor: pointer;
        color: #555555;
        font-family: 'Roboto', sans-serif;
        font-size: 14px;
        font-weight: 500;
        text-align: left;
        transition: all 0.2s ease;
        box-sizing: border-box;
    }

    .dark-toggle-btn:hover {
        background-color: #f5f5f5;
        color: #1a1a1a;
        border-left-color: #1565C0;
    }

    /* --- Main Layout --- */
    .main-layout {
        position: relative;
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        background-color: #f5f5f5;
        transition: background-color 0.3s ease;
    }

    .content-container {
        flex: 1;
        overflow-y: auto;
        padding-bottom: 70px;
        scrollbar-width: none;
        -ms-overflow-style: none;
    }
    .content-container::-webkit-scrollbar { display: none; }

    /* --- Bottom Nav (Mobile) --- */
    .bottom-nav {
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 65px;
        background-color: #ffffff;
        display: flex;
        justify-content: space-around;
        align-items: center;
        box-shadow: 0 -2px 10px rgba(0,0,0,0.08);
        z-index: 1000;
        border-top: 1px solid #eeeeee;
        transition: background-color 0.3s ease, border-color 0.3s ease;
    }

    .nav-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-decoration: none;
        color: #9e9e9e;
        flex: 1;
        height: 100%;
        transition: color 0.2s ease;
    }
    .nav-item.active { color: #1565C0; }
    .nav-item.active .icon { transform: translateY(-2px); }
    .icon { font-size: 24px; margin-bottom: 3px; transition: transform 0.2s; }
    .label { font-size: 10px; font-weight: 500; letter-spacing: 0.3px; }

    .dark-toggle-mobile {
        background: none;
        border: none;
        cursor: pointer;
        font-family: 'Roboto', sans-serif;
        padding: 0;
    }

    /* ============================= */
    /* DARK MODE overrides           */
    /* ============================= */
    .main-viewport.dark {
        background-color: #151514;
    }

    .main-viewport.dark .sidebar {
        background-color: #151514 !important;
        border-right-color: #2a2a28 !important;
    }

    .main-viewport.dark .sidebar-header {
        border-bottom-color: #2a2a28 !important;
    }

    .main-viewport.dark .sidebar-item {
        color: #a0a09e;
    }

    .main-viewport.dark .sidebar-item:hover {
        background-color: #222220;
        color: #f0f0ee;
    }

    .main-viewport.dark .sidebar-item.active {
        background-color: #1a2b3e !important;
        color: #60a5fa !important;
        border-left-color: #60a5fa !important;
    }

    /* Target the component host directly in dark mode */
    :host-context(html.dark-mode) {
        background-color: #151514 !important;
    }

    .main-viewport.dark .sidebar-divider {
        background-color: #2a2a28 !important;
    }

    .main-viewport.dark .dark-toggle-btn {
        color: #a0a09e !important;
    }

    .main-viewport.dark .dark-toggle-btn:hover {
        background-color: #222220 !important;
        color: #f0f0ee !important;
        border-left-color: #60a5fa !important;
    }

    .main-viewport.dark .main-layout {
        background-color: #151514 !important;
    }

    .main-viewport.dark .bottom-nav {
        background-color: #151514 !important;
        border-top-color: #2a2a28 !important;
        box-shadow: 0 -2px 10px rgba(0,0,0,0.4) !important;
    }

    .main-viewport.dark .nav-item {
        color: #666664;
    }

    .main-viewport.dark .nav-item.active {
        color: #60a5fa;
    }

    .main-viewport.dark .dark-toggle-mobile {
        color: #666664;
    }

    /* --- DESKTOP BREAKPOINT --- */
    @media (min-width: 768px) {
        .main-viewport { justify-content: flex-start; }
        .sidebar { display: flex; }
        .bottom-nav { display: none; }
        .main-layout { max-width: none; box-shadow: none; flex: 1; }
        .content-container { padding-bottom: 0; }
    }
  `]
})
export class MainLayoutComponent implements OnInit {
    darkMode = false;
    isBranchUser = false;

    constructor(@Inject(PLATFORM_ID) private platformId: object) {}

    ngOnInit() {
        if (isPlatformBrowser(this.platformId)) {
            const saved = localStorage.getItem('kyros-theme');
            this.darkMode = saved === 'dark';
            this.applyBodyClass();

            // Detect if logged in as branch user
            this.isBranchUser = localStorage.getItem('userRole') === 'sucursal';
        }
    }

    toggleDarkMode() {
        this.darkMode = !this.darkMode;
        if (isPlatformBrowser(this.platformId)) {
            localStorage.setItem('kyros-theme', this.darkMode ? 'dark' : 'light');
        }
        this.applyBodyClass();
    }

    private applyBodyClass() {
        if (this.darkMode) {
            document.body.classList.add('dark-mode');
            document.documentElement.classList.add('dark-mode');
        } else {
            document.body.classList.remove('dark-mode');
            document.documentElement.classList.remove('dark-mode');
        }
    }
}
