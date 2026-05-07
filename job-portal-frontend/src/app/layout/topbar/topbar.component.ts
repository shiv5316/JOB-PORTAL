import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from '@app/core/services/auth.service';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="topbar">
      <span class="topbar-greeting">
        Welcome back, {{ userEmail() }}
      </span>
    </header>
  `,
  styles: [`
    .topbar {
      height: 52px;
      display: flex;
      align-items: center;
      padding: 0 1.5rem;
      background: var(--color-surface);
      border-bottom: 1px solid var(--color-border);
    }
    .topbar-greeting {
      font-size: 0.82rem;
      color: var(--color-text-muted);
      font-family: 'DM Sans', sans-serif;
    }
  `],
})
export class TopbarComponent {
  private readonly auth = inject(AuthService);
  userEmail = () => this.auth.currentUser()?.email ?? '';
}
