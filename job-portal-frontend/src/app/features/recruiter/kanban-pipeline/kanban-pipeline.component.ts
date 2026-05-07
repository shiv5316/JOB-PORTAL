import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { DragDropModule, CdkDragDrop, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ApplicationApiService } from '@app/core/api/application-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { InitialsPipe } from '@app/shared/pipes/initials.pipe';
import { Application, ApplicationStatus } from '@app/core/models';

type KanbanColumn = {
  status: ApplicationStatus;
  label: string;
  items: Application[];
};

@Component({
  selector: 'app-kanban-pipeline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, MatButtonModule, DragDropModule, PageHeaderComponent, InitialsPipe],
  template: `
    <app-page-header title="Pipeline" />

    @if (loading()) {
      <div class="flex gap-4">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="flex-1 h-64 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else {
      <div class="flex gap-4 overflow-x-auto pb-4">
        @for (col of columns(); track col.status) {
          <div class="flex-shrink-0 w-72">
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-sm font-semibold text-[var(--color-text-primary)]">{{ col.label }}</h3>
              <span class="text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-raised)] px-2 py-0.5 rounded-full">
                {{ col.items.length }}
              </span>
            </div>
            <div
              cdkDropList
              [id]="col.status"
              [cdkDropListData]="col.items"
              [cdkDropListConnectedTo]="connectedLists"
              (cdkDropListDropped)="onDrop($event)"
              class="min-h-32 space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3"
            >
              @for (app of col.items; track app.id) {
                <div
                  cdkDrag
                  class="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 cursor-grab active:cursor-grabbing shadow-sm"
                >
                  <div class="flex items-center gap-2 mb-2">
                    <div class="w-8 h-8 rounded-full bg-[var(--color-accent)] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {{ (app.applicantName || app.jobSeekerId || 'A') | initials }}
                    </div>
                    <p class="text-sm font-medium text-[var(--color-text-primary)] truncate">
                      {{ app.applicantName || 'Applicant #' + app.jobSeekerId.substring(0, 8) }}
                    </p>
                  </div>
                  <p class="text-xs text-[var(--color-text-muted)] mb-1">{{ app.jobTitle || 'Job #' + app.jobId.substring(0, 8) }}</p>
                  <p class="text-xs text-[var(--color-text-muted)] mb-3">{{ app.appliedAt | date:'mediumDate' }}</p>
                  <a [routerLink]="['/recruiter/candidates', app.id]" mat-stroked-button class="text-xs w-full">
                    View Profile
                  </a>
                </div>
              }
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class KanbanPipelineComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly appApi = inject(ApplicationApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly columns = signal<KanbanColumn[]>([
    { status: 'Submitted', label: 'Submitted', items: [] },
    { status: 'Reviewed', label: 'Reviewed', items: [] },
    { status: 'Shortlisted', label: 'Shortlisted', items: [] },
    { status: 'Rejected', label: 'Rejected', items: [] },
  ]);

  readonly connectedLists = ['Submitted', 'Reviewed', 'Shortlisted', 'Rejected'];

  ngOnInit(): void {
    const jobId = this.route.snapshot.paramMap.get('jobId')!;
    const statusFilter = this.route.snapshot.queryParamMap.get('status') as ApplicationStatus | null;
    const shortlistedFilter = this.route.snapshot.queryParamMap.get('shortlisted') === 'true';
    const opts = { status: statusFilter ?? undefined, shortlisted: shortlistedFilter || undefined };
    this.appApi.getByJob(jobId, opts).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (apps: Application[]) => {
        const cols = this.columns().map(col => ({
          ...col,
          items: apps.filter((a: Application) => a.status === col.status),
        }));
        this.columns.set(cols);
        this.loading.set(false);
      },
      error: () => {
        this.toast.error('Failed to load pipeline.');
        this.loading.set(false);
      },
    });
  }

  onDrop(event: CdkDragDrop<Application[]>): void {
    if (event.previousContainer === event.container) {
      const cols = [...this.columns()];
      const col = cols.find(c => c.status === event.container.id)!;
      moveItemInArray(col.items, event.previousIndex, event.currentIndex);
      this.columns.set(cols);
      return;
    }

    const cols = [...this.columns()];
    const prevCol = cols.find(c => c.status === event.previousContainer.id)!;
    const nextCol = cols.find(c => c.status === event.container.id)!;
    const app = prevCol.items[event.previousIndex];
    const newStatus = nextCol.status;

    // Optimistically move
    transferArrayItem(prevCol.items, nextCol.items, event.previousIndex, event.currentIndex);
    this.columns.set([...cols]);

    const apiCall = newStatus === 'Shortlisted'
      ? this.appApi.shortlist(app.id)
      : this.appApi.updateStatus(app.id, newStatus);

    apiCall.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => {
        // Revert
        const revertCols = [...this.columns()];
        const revertNext = revertCols.find(c => c.status === newStatus)!;
        const revertPrev = revertCols.find(c => c.status === app.status)!;
        const idx = revertNext.items.findIndex(a => a.id === app.id);
        if (idx !== -1) {
          transferArrayItem(revertNext.items, revertPrev.items, idx, event.previousIndex);
          this.columns.set([...revertCols]);
        }
        this.toast.error('Failed to update application status.');
      },
    });
  }
}
