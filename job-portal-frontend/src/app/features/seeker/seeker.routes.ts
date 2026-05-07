import { Routes } from '@angular/router';
import { AppShellComponent } from '@app/layout/app-shell/app-shell.component';

export const seekerRoutes: Routes = [
  {
    path: '',
    component: AppShellComponent,
    data: { role: 'JobSeeker' },
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./dashboard/seeker-dashboard.component').then(m => m.SeekerDashboardComponent),
      },
      {
        path: 'jobs',
        loadComponent: () =>
          import('./job-search/job-search.component').then(m => m.JobSearchComponent),
      },
      {
        path: 'jobs/:id',
        loadComponent: () =>
          import('./job-detail/job-detail.component').then(m => m.JobDetailComponent),
      },
      {
        path: 'applications',
        loadComponent: () =>
          import('./applications-list/applications-list.component').then(m => m.ApplicationsListComponent),
      },
      {
        path: 'applications/:id',
        loadComponent: () =>
          import('./application-detail/application-detail.component').then(m => m.ApplicationDetailComponent),
      },
      {
        path: 'resumes',
        loadComponent: () =>
          import('./resume-list/resume-list.component').then(m => m.ResumeListComponent),
      },
      {
        path: 'resumes/builder/:id',
        loadComponent: () =>
          import('./resume-builder/resume-builder.component').then(m => m.ResumeBuilderComponent),
      },
      {
        path: 'resumes/builder',
        loadComponent: () =>
          import('./resume-builder/resume-builder.component').then(m => m.ResumeBuilderComponent),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./profile/seeker-profile.component').then(m => m.SeekerProfileComponent),
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },
];
