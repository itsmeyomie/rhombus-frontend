import { Routes } from '@angular/router';
import { authGuard, loginGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./components/login/login.component').then(m => m.LoginComponent),
    canActivate: [loginGuard]
  },
  {
    path: '',
    redirectTo: '/login',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./components/dashboard/dashboard.component').then(m => m.DashboardComponent),
    canActivate: [authGuard]
  },
  {
    path: 'queue',
    loadComponent: () => import('./components/queue/queue.component').then(m => m.QueueComponent),
    canActivate: [authGuard]
  },
  {
    path: 'allocated',
    loadComponent: () => import('./components/allocated/allocated.component').then(m => m.AllocatedComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'completed',
    loadComponent: () => import('./components/completed/completed.component').then(m => m.CompletedComponent),
    canActivate: [authGuard]
  },
  {
    path: 'registry',
    loadComponent: () => import('./components/registry/registry.component').then(m => m.RegistryComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'users',
    loadComponent: () => import('./components/user-management/user-management.component').then(m => m.UserManagementComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'reports',
    loadComponent: () => import('./components/reports/reports.component').then(m => m.ReportsComponent),
    canActivate: [adminGuard]
  },
  {
    path: '**',
    redirectTo: '/login'
  }
];
