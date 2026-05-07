import { Routes } from '@angular/router';
import { AppShellComponent } from '@app/layout/app-shell/app-shell.component';

export const adminRoutes: Routes = [
  {
    path: '',
    component: AppShellComponent,
    data: { role: 'Admin' },
    children: [
      { path: 'dashboard', loadComponent: () => import('./dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent) },
      { path: 'users', loadComponent: () => import('./user-management/user-management.component').then(m => m.UserManagementComponent) },
      { path: 'moderation', loadComponent: () => import('./job-moderation/job-moderation.component').then(m => m.JobModerationComponent) },
      { path: 'revenue', loadComponent: () => import('./revenue-reports/revenue-reports.component').then(m => m.RevenueReportsComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },
];
