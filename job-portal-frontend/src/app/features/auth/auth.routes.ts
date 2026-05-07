import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { Router } from '@angular/router';
import { AuthLayoutComponent } from '@app/layout/auth-layout/auth-layout.component';
import { AuthService } from '@app/core/services/auth.service';

// Generic guard: redirect already-logged-in users to their dashboard
const authRedirectGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();
  if (!user) return true;
  switch (user.role) {
    case 'JobSeeker': return router.createUrlTree(['/seeker/dashboard']);
    case 'Recruiter': return router.createUrlTree(['/recruiter/dashboard']);
    case 'Admin': return router.createUrlTree(['/admin/dashboard']);
    default: return true;
  }
};

// Role-specific guard: if logged in as the SAME role → go to dashboard.
// If logged in as a DIFFERENT role → clear session and allow login page.
const seekerLoginGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();
  if (!user) return true;
  if (user.role === 'JobSeeker') return router.createUrlTree(['/seeker/dashboard']);
  auth.clearSession();
  return true;
};

const recruiterLoginGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();
  if (!user) return true;
  if (user.role === 'Recruiter') return router.createUrlTree(['/recruiter/dashboard']);
  auth.clearSession();
  return true;
};

const adminLoginGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();
  if (!user) return true;
  if (user.role === 'Admin') return router.createUrlTree(['/admin/dashboard']);
  auth.clearSession();
  return true;
};

export const authRoutes: Routes = [
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      { path: 'login', canActivate: [authRedirectGuard], loadComponent: () => import('./login/login.component').then(m => m.LoginComponent) },
      { path: 'login/seeker', canActivate: [seekerLoginGuard], loadComponent: () => import('./login/seeker-login.component').then(m => m.SeekerLoginComponent) },
      { path: 'login/recruiter', canActivate: [recruiterLoginGuard], loadComponent: () => import('./login/recruiter-login.component').then(m => m.RecruiterLoginComponent) },
      { path: 'login/admin', canActivate: [adminLoginGuard], loadComponent: () => import('./login/admin-login.component').then(m => m.AdminLoginComponent) },
      { path: 'register', canActivate: [authRedirectGuard], loadComponent: () => import('./register/register.component').then(m => m.RegisterComponent) },
      { path: 'forgot-password', loadComponent: () => import('./forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent) },
      { path: 'reset-password', loadComponent: () => import('./reset-password/reset-password.component').then(m => m.ResetPasswordComponent) },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },
];
