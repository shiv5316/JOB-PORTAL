import { Routes } from '@angular/router';
import { AppShellComponent } from '@app/layout/app-shell/app-shell.component';

export const recruiterRoutes: Routes = [
  {
    path: '',
    component: AppShellComponent,
    data: { role: 'Recruiter' },
    children: [
      { path: 'dashboard', loadComponent: () => import('./dashboard/recruiter-dashboard.component').then(m => m.RecruiterDashboardComponent) },
      { path: 'jobs', loadComponent: () => import('./job-list/job-list.component').then(m => m.JobListComponent) },
      { path: 'jobs/new', loadComponent: () => import('./job-form/job-form.component').then(m => m.JobFormComponent) },
      { path: 'jobs/:id/edit', loadComponent: () => import('./job-form/job-form.component').then(m => m.JobFormComponent) },
      { path: 'pipeline', loadComponent: () => import('./pipeline-overview/pipeline-overview.component').then(m => m.PipelineOverviewComponent) },
      { path: 'pipeline/:jobId', loadComponent: () => import('./kanban-pipeline/kanban-pipeline.component').then(m => m.KanbanPipelineComponent) },
      { path: 'candidates/:id', loadComponent: () => import('./candidate-profile/candidate-profile.component').then(m => m.CandidateProfileComponent) },
      { path: 'wallet', loadComponent: () => import('./wallet/wallet.component').then(m => m.WalletComponent) },
      { path: 'transactions', loadComponent: () => import('./transactions/transactions.component').then(m => m.TransactionsComponent) },
      { path: 'company/new', loadComponent: () => import('./company-form/company-form.component').then(m => m.CompanyFormComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },
];
