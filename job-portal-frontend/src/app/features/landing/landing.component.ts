import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '@app/core/services/auth.service';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterModule, MatIconModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
})
export class LandingComponent {
  private readonly auth = inject(AuthService);

  readonly currentUser = this.auth.currentUser;

  readonly dashboardRoute = computed(() => {
    const user = this.currentUser();
    if (!user) return null;
    switch (user.role) {
      case 'JobSeeker': return '/seeker/dashboard';
      case 'Recruiter': return '/recruiter/dashboard';
      case 'Admin': return '/admin/dashboard';
      default: return null;
    }
  });

  readonly roleLabel = computed(() => {
    const user = this.currentUser();
    if (!user) return '';
    switch (user.role) {
      case 'JobSeeker': return 'My Dashboard';
      case 'Recruiter': return 'Recruiter Portal';
      case 'Admin': return 'Admin Portal';
      default: return 'Dashboard';
    }
  });
}
