import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

export interface Breadcrumb {
  label: string;
  route?: string;
}

@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-6">
      @if (breadcrumbs?.length) {
        <nav class="flex items-center gap-1 text-xs text-[var(--color-text-muted)] mb-2">
          @for (crumb of breadcrumbs; track crumb.label; let last = $last) {
            @if (crumb.route && !last) {
              <a [routerLink]="crumb.route" class="hover:text-[var(--color-accent)]">{{ crumb.label }}</a>
              <span>/</span>
            } @else {
              <span [class.text-[var(--color-text-primary)]]="last">{{ crumb.label }}</span>
            }
          }
        </nav>
      }
      <div class="flex items-start justify-between">
        <div>
          <h1 class="text-2xl font-bold text-[var(--color-text-primary)]" style="font-family: 'Sora', sans-serif">{{ title }}</h1>
          @if (subtitle) {
            <p class="text-sm text-[var(--color-text-muted)] mt-1">{{ subtitle }}</p>
          }
        </div>
        <ng-content select="[actions]" />
      </div>
    </div>
  `,
})
export class PageHeaderComponent {
  @Input() title: string = '';
  @Input() subtitle?: string;
  @Input() breadcrumbs?: Breadcrumb[];
}
