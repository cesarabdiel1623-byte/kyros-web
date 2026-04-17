import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, RouterLink, RouterLinkActive } from '@angular/router';

@Component({
    selector: 'app-main-layout',
    standalone: true,
    imports: [CommonModule, RouterModule, RouterLink, RouterLinkActive],
    template: `
    <div class="main-viewport">
        <!-- Sidebar Navigation (Desktop Only) -->
        <nav class="sidebar">
            <div class="sidebar-header">
                <img src="assets/logo_mobile.png" alt="Kyros" class="sidebar-logo">
                <h1 class="sidebar-title">Kyros</h1>
            </div>
            
            <div class="sidebar-links">
                <a routerLink="/main/reception" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">dashboard</span>
                    <span class="sidebar-label">Recepción</span>
                </a>
                
                <a routerLink="/main/calendar" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">calendar_today</span>
                    <span class="sidebar-label">Calendario</span>
                </a>
                
                <a routerLink="/main/management" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">store</span>
                    <span class="sidebar-label">Gestión</span>
                </a>
                
                <a routerLink="/main/profile" routerLinkActive="active" class="sidebar-item">
                    <span class="material-icons sidebar-icon">person</span>
                    <span class="sidebar-label">Perfil</span>
                </a>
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
                <a routerLink="/main/reception" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">dashboard</span>
                    <span class="label">Recepción</span>
                </a>
                
                <a routerLink="/main/calendar" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">calendar_today</span>
                    <span class="label">Calendario</span>
                </a>
                
                <a routerLink="/main/management" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">store</span>
                    <span class="label">Gestión</span>
                </a>
                
                <a routerLink="/main/profile" routerLinkActive="active" class="nav-item">
                    <span class="material-icons icon">person</span>
                    <span class="label">Perfil</span>
                </a>
            </nav>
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

    .main-viewport {
        display: flex;
        width: 100%;
        height: 100%;
        background-color: #e0e0e0;
    }
    
    /* --- Sidebar (Desktop) --- */
    .sidebar {
        display: none; /* Hidden by default (Mobile) */
        width: 280px;
        background: white;
        border-right: 1px solid #ddd;
        flex-direction: column;
        z-index: 100;
    }

    .sidebar-header {
        padding: 24px;
        display: flex;
        align-items: center;
        border-bottom: 1px solid #f0f0f0;
    }
    
    .sidebar-logo { width: 40px; height: 40px; border-radius: 8px; margin-right: 12px; }
    .sidebar-title { font-size: 18px; font-weight: bold; color: #333; margin: 0; }

    .sidebar-links { flex: 1; padding: 16px 0; overflow-y: auto; }

    .sidebar-item {
        display: flex;
        align-items: center;
        padding: 12px 24px;
        color: #666;
        text-decoration: none;
        transition: all 0.2s;
        border-left: 4px solid transparent;
        font-weight: 500;
    }

    .sidebar-item:hover { background-color: #f5f5f5; color: #333; }
    
    .sidebar-item.active {
        background-color: #f0ebff;
        color: #673AB7;
        border-left-color: #673AB7;
    }

    .sidebar-icon { margin-right: 16px; font-size: 22px; }
    .sidebar-label { font-size: 15px; }

    .sidebar-footer { padding: 16px; text-align: center; border-top: 1px solid #f0f0f0; }
    .version-text { color: #aaa; font-size: 12px; margin: 0; }

    /* --- Main Layout --- */
    .main-layout {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      background-color: #f5f5f5;
    }
    
    /* Mobile Default Styles */
    .main-viewport {
        justify-content: center; /* Center the mobile app view */
    }
    .main-layout {
        max-width: 480px; /* Restrict width on mobile-like view */
        box-shadow: 0 0 20px rgba(0,0,0,0.1);
    }
    .bottom-nav { display: flex; } /* Show bottom nav on mobile */


    .content-container {
      flex: 1;
      overflow-y: auto;
      padding-bottom: 70px; /* Space for bottom nav */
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
      background-color: white;
      justify-content: space-around;
      align-items: center;
      box-shadow: 0 -2px 10px rgba(0,0,0,0.08);
      z-index: 1000;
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
    .nav-item.active { color: #673AB7; }
    .nav-item.active .icon { transform: translateY(-2px); }
    .icon { font-size: 26px; margin-bottom: 4px; transition: transform 0.2s; }
    .label { font-size: 11px; font-weight: 500; letter-spacing: 0.3px; }


    /* --- DESKTOP RESPONSIVE BREAKPOINT --- */
    @media (min-width: 768px) {
        /* Reset Viewport centering */
        .main-viewport {
            justify-content: flex-start;
            background-color: #f5f5f5;
        }

        /* Show Sidebar */
        .sidebar { display: flex; }

        /* Hide Bottom Nav */
        .bottom-nav { display: none; }

        /* Expand Main Layout */
        .main-layout {
            max-width: none; /* Remove width restriction */
            box-shadow: none;
            flex: 1;
        }

        /* Remove padding for content container since no bottom nav */
        .content-container {
            padding-bottom: 0;
        }
    }
  `]
})
export class MainLayoutComponent { }
