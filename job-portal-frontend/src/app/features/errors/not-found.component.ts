import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '@app/core/services/auth.service';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center min-h-screen text-center p-8">
      <div class="text-8xl font-bold text-[var(--color-accent)] mb-4" style="font-family:'Sora',sans-serif">404</div>
      <h1 class="text-2xl font-semibold text-[var(--color-text-primary)] mb-2">Page Not Found</h1>
      <p class="text-[var(--color-text-muted)] mb-8">The page you're looking for doesn't exist.</p>
      <a [routerLink]="dashboardRoute()" mat-raised-button color="primary">Go to Dashboard</a>
    </div>
  `,
})
export default class NotFoundComponent {
  private readonly auth = inject(AuthService);

  dashboardRoute = computed(() => {
    const role = this.auth.currentUser()?.role;
    if (role === 'Recruiter') return '/recruiter/dashboard';
    if (role === 'Admin') return '/admin/dashboard';
    if (role === 'JobSeeker') return '/seeker/dashboard';
    return '/auth/login';
  });
}
