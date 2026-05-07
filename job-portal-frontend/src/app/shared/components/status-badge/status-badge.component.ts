import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';

interface StatusConfig {
  label: string;
  bg: string;
  text: string;
}

const STATUS_MAP: Record<string, StatusConfig> = {
  Submitted:   { label: 'Submitted',   bg: '#EFF6FF', text: '#2563EB' },
  Reviewed:    { label: 'Reviewed',    bg: '#FFFBEB', text: '#D97706' },
  Shortlisted: { label: 'Shortlisted', bg: '#F0FDF4', text: '#16A34A' },
  Rejected:    { label: 'Rejected',    bg: '#FFF1F2', text: '#E11D48' },
  Withdrawn:   { label: 'Withdrawn',   bg: '#F3F4F6', text: '#6B7280' },
  Pending:     { label: 'Pending',     bg: '#FFF7ED', text: '#EA580C' },
  Approved:    { label: 'Approved',    bg: '#F0FDF4', text: '#16A34A' },
  Flagged:     { label: 'Flagged',     bg: '#FFF1F2', text: '#E11D48' },
  Open:        { label: 'Open',        bg: '#F0FDF4', text: '#16A34A' },
  Closed:      { label: 'Closed',      bg: '#FFFBEB', text: '#D97706' },
  Archived:    { label: 'Archived',    bg: '#F3F4F6', text: '#6B7280' },
  Removed:     { label: 'Removed',     bg: '#FFF1F2', text: '#E11D48' },
};

const DEFAULT_CONFIG: StatusConfig = { label: 'Unknown', bg: '#F3F4F6', text: '#6B7280' };

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [style.background]="config().bg" [style.color]="config().text"
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium">
      <span class="w-1.5 h-1.5 rounded-full" [style.background]="config().text"></span>
      {{ config().label }}
    </span>
  `,
})
export class StatusBadgeComponent {
  status = input<string>('');

  config = computed<StatusConfig>(() => {
    return STATUS_MAP[this.status()] ?? { ...DEFAULT_CONFIG, label: this.status() || 'Unknown' };
  });
}
