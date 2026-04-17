import { Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { VideoSplashComponent } from './splash/video-splash.component';
import { MainLayoutComponent } from './main/main-layout.component';
import { Component } from '@angular/core';
import { CalendarComponent } from './main/calendar/calendar.component';
import { ManagementComponent } from './main/management/management.component';
import { ProfileComponent } from './main/profile/profile.component';
import { ServicesComponent, EmployeesComponent, BranchesComponent } from './main/management/sub-features';
import { NewServiceComponent } from './main/management/new-service.component';
import { NewEmployeeComponent } from './main/management/new-employee.component';
import { NewBranchComponent } from './main/management/new-branch.component';
import { SettingsComponent, HelpComponent } from './main/profile/profile-sub-features';
import { StatisticsComponent } from './main/statistics/statistics.component';
import { authGuard, guestGuard, subscriptionGuard } from './auth.guard';
import { AuthCallbackComponent } from './auth-callback/auth-callback.component';

export const routes: Routes = [
    // Ruta por defecto: Landing Page
    { path: '', redirectTo: 'landing', pathMatch: 'full' },

    // Pantallas de Autenticación y Carga
    { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
    { path: 'register', loadComponent: () => import('./login/register.component').then(m => m.RegisterComponent), canActivate: [guestGuard] },
    { path: 'splash', component: VideoSplashComponent, canActivate: [authGuard] },
    { path: 'onboarding', loadComponent: () => import('./onboarding/onboarding.component').then(m => m.OnboardingComponent), canActivate: [authGuard] },
    { path: 'landing', loadComponent: () => import('./landing/landing').then(m => m.Landing) },
    // Google OAuth callback handler
    { path: 'auth/callback', component: AuthCallbackComponent },

    // Layout Principal (Protegido por Auth idealmente, pero abierto por ahora)
    {
        path: 'main',
        component: MainLayoutComponent,
        canActivate: [subscriptionGuard],
        children: [
            { path: '', redirectTo: 'calendar', pathMatch: 'full' },
            { path: 'calendar', component: CalendarComponent },
            { path: 'management', component: ManagementComponent },
            { path: 'management/services', component: ServicesComponent },
            { path: 'management/services/new', component: NewServiceComponent },
            { path: 'management/services/:id', component: NewServiceComponent }, // Edit Route
            { path: 'management/employees', component: EmployeesComponent },
            { path: 'management/employees/new', component: NewEmployeeComponent },
            { path: 'management/employees/:id', component: NewEmployeeComponent }, // Edit Route
            { path: 'management/branches', component: BranchesComponent },
            { path: 'management/branches/new', component: NewBranchComponent },
            { path: 'management/branches/:id', component: NewBranchComponent }, // Edit Route
            { path: 'statistics', component: StatisticsComponent },
            { path: 'profile', component: ProfileComponent },
            { path: 'profile/settings', component: SettingsComponent },
            { path: 'profile/help', component: HelpComponent },
        ]
    },

    // Wildcard para redirigir errores
    { path: '**', redirectTo: 'login' }
];
