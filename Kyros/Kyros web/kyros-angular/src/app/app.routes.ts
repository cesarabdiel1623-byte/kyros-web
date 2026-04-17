import { Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { VideoSplashComponent } from './splash/video-splash.component';
import { MainLayoutComponent } from './main/main-layout.component';
import { Component } from '@angular/core';
import { CalendarComponent } from './main/calendar/calendar.component';
import { ReceptionComponent } from './main/reception/reception.component';
import { ManagementComponent } from './main/management/management.component';
import { ProfileComponent } from './main/profile/profile.component';
import { ServicesComponent, EmployeesComponent, BranchesComponent } from './main/management/sub-features';
import { NewServiceComponent } from './main/management/new-service.component';
import { NewEmployeeComponent } from './main/management/new-employee.component';
import { NewBranchComponent } from './main/management/new-branch.component';
import { NewAppointmentComponent } from './main/reception/new-appointment.component';
import { SettingsComponent, HelpComponent } from './main/profile/profile-sub-features';

export const routes: Routes = [
    // Ruta por defecto: Login
    { path: '', redirectTo: 'login', pathMatch: 'full' },

    // Pantallas de Autenticación y Carga
    { path: 'login', component: LoginComponent },
    { path: 'register', loadComponent: () => import('./login/register.component').then(m => m.RegisterComponent) },
    { path: 'splash', component: VideoSplashComponent },

    // Layout Principal (Protegido por Auth idealmente, pero abierto por ahora)
    {
        path: 'main',
        component: MainLayoutComponent,
        children: [
            { path: '', redirectTo: 'calendar', pathMatch: 'full' },
            { path: 'calendar', component: CalendarComponent },
            { path: 'reception', component: ReceptionComponent },
            { path: 'reception/new', component: NewAppointmentComponent },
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
            { path: 'profile', component: ProfileComponent },
            { path: 'profile/settings', component: SettingsComponent },
            { path: 'profile/help', component: HelpComponent },
        ]
    },

    // Wildcard para redirigir errores
    { path: '**', redirectTo: 'login' }
];
