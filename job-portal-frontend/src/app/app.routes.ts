import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/role.guard';

export const appRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/landing/landing.component').then((m) => m.LandingComponent),
    pathMatch: 'full',
  },
  {
    path: 'auth',
    loadChildren: () =>
      import('./features/auth/auth.routes').then((m) => m.authRoutes),
  },
  {
    path: 'seeker',
    canActivate: [roleGuard('JobSeeker')],
    loadChildren: () =>
      import('./features/seeker/seeker.routes').then((m) => m.seekerRoutes),
  },
  {
    path: 'recruiter',
    canActivate: [roleGuard('Recruiter')],
    loadChildren: () =>
      import('./features/recruiter/recruiter.routes').then(
        (m) => m.recruiterRoutes
      ),
  },
  {
    path: 'admin',
    canActivate: [roleGuard('Admin')],
    loadChildren: () =>
      import('./features/admin/admin.routes').then((m) => m.adminRoutes),
  },
  {
    path: '403',
    loadComponent: () =>
      import('./features/errors/forbidden.component'),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./features/errors/not-found.component'),
  },
];
