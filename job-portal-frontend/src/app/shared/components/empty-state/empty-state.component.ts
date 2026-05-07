import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center py-16 text-center">
      <div class="w-24 h-24 rounded-full bg-[var(--color-surface-raised)] flex items-center justify-center mb-4">
        <mat-icon class="text-4xl text-[var(--color-text-muted)]">inbox</mat-icon>
      </div>
      <h3 class="text-lg font-semibold text-[var(--color-text-primary)] mb-2">{{ title }}</h3>
      <p class="text-sm text-[var(--color-text-muted)] max-w-sm">{{ message }}</p>
      @if (actionLabel && actionRoute) {
        <a [routerLink]="actionRoute" mat-raised-button color="primary" class="mt-6">
          {{ actionLabel }}
        </a>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  @Input() title: string = '';
  @Input() message: string = '';
  @Input() actionLabel?: string;
  @Input() actionRoute?: string;
}
