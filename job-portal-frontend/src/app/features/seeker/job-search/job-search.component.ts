import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { DecimalPipe, SlicePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { JobApiService } from '@app/core/api/job-api.service';
import { Job, JobSearchRequest } from '@app/core/models';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { EmptyStateComponent } from '@app/shared/components/empty-state/empty-state.component';
import { TimeAgoPipe } from '@app/shared/pipes/time-ago.pipe';

@Component({
  selector: 'app-job-search',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    SlicePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    TimeAgoPipe,
  ],
  template: `
    <app-page-header title="Find Jobs" subtitle="Discover your next career opportunity">
      <div actions>
        <span class="results-count">
          <mat-icon class="count-icon">work</mat-icon>
          {{ totalCount() | number }} jobs found
        </span>
      </div>
    </app-page-header>

    <!-- Search Bar -->
    <div class="search-hero">
      <form [formGroup]="filterForm" class="search-bar">
        <mat-icon class="search-icon">search</mat-icon>
        <input type="text" formControlName="keyword" placeholder="Job title, skills, or keywords..."
               class="search-input" id="job-search-keyword" />
        <div class="search-divider"></div>
        <mat-icon class="search-icon">location_on</mat-icon>
        <input type="text" formControlName="location" placeholder="City or remote..."
               class="location-input" id="job-search-location" />
      </form>
    </div>

    <!-- Filter chips -->
    <div class="filter-row">
      <div class="filter-group">
      </div>
    </div>

    <!-- Loading state -->
    @if (loading()) {
      <div class="loading-state">
        <mat-spinner diameter="40"></mat-spinner>
        <span class="loading-text">Searching jobs...</span>
      </div>
    }

    <!-- Results -->
    @if (!loading() && jobs().length === 0) {
      <app-empty-state
        title="No jobs found"
        message="Try adjusting your search filters or keywords to find more opportunities."
      />
    }

    @if (!loading() && jobs().length > 0) {
      <div class="job-grid">
        @for (job of jobs(); track job.id) {
          <div class="job-card" (click)="viewJob(job.id)" id="job-card-{{job.id}}">
            <div class="card-header">
              <div class="company-avatar">
                {{ job.companyName?.charAt(0) ?? 'C' }}
              </div>
              <div class="card-header-info">
                <h3 class="job-title">{{ job.title }}</h3>
                <p class="company-name">{{ job.companyName }}</p>
              </div>
              <app-status-badge [status]="job.jobType" />
            </div>

            <div class="card-meta">
              <span class="meta-item">
                <mat-icon class="meta-icon">location_on</mat-icon>
                {{ job.location }}
              </span>
              @if (job.salaryMin || job.salaryMax) {
                <span class="meta-item">
                  <mat-icon class="meta-icon">payments</mat-icon>
                  ₹{{ job.salaryMin | number:'1.0-0' }} – ₹{{ job.salaryMax | number:'1.0-0' }}
                </span>
              }
              <span class="meta-item">
                <mat-icon class="meta-icon">schedule</mat-icon>
                {{ job.postedAt | timeAgo }}
              </span>
            </div>

            @if (job.description) {
              <p class="card-description">{{ job.description | slice:0:150 }}{{ job.description.length > 150 ? '...' : '' }}</p>
            }

            <div class="card-footer">
              <button mat-flat-button class="apply-btn" id="job-apply-{{job.id}}">
                View & Apply
                <mat-icon class="apply-arrow">arrow_forward</mat-icon>
              </button>
              @if (job.applicationCount != null) {
                <span class="applicant-count">
                  <mat-icon class="applicant-icon">people</mat-icon>
                  {{ job.applicationCount }} applicant{{ job.applicationCount !== 1 ? 's' : '' }}
                </span>
              }
            </div>
          </div>
        }
      </div>

      <mat-paginator
        [length]="totalCount()"
        [pageSize]="pageSize"
        [pageIndex]="currentPage()"
        [pageSizeOptions]="[10, 20, 50]"
        (page)="onPageChange($event)"
        showFirstLastButtons
        class="paginator"
      />
    }
  `,
  styles: [`
    :host { display: block; }

    .results-count {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.85rem;
      color: var(--color-text-muted);
      font-family: 'DM Sans', sans-serif;
    }
    .count-icon { font-size: 18px; width: 18px; height: 18px; color: var(--color-accent); }

    /* Search hero */
    .search-hero { margin-bottom: 1rem; }
    .search-bar {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1.25rem;
      background: var(--color-surface);
      border: 2px solid var(--color-border);
      border-radius: 16px;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .search-bar:focus-within {
      border-color: #6366f1;
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
    }
    .search-icon { color: var(--color-text-muted); font-size: 22px; width: 22px; height: 22px; flex-shrink: 0; }
    .search-input, .location-input {
      border: none; outline: none; background: transparent;
      font-size: 0.95rem; font-family: 'DM Sans', sans-serif;
      color: var(--color-text-primary); flex: 1; min-width: 0;
    }
    .search-input::placeholder, .location-input::placeholder { color: var(--color-text-muted); }
    .search-divider { width: 1px; height: 28px; background: var(--color-border); flex-shrink: 0; }

    /* Filters */
    .filter-row {
      display: flex; align-items: center; gap: 0.75rem;
      margin-bottom: 1.5rem; flex-wrap: wrap;
    }
    .filter-group { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .filter-field { width: 160px; }
    .filter-field ::ng-deep .mat-mdc-form-field-subscript-wrapper { display: none; }
    .clear-btn {
      border-radius: 10px !important; font-size: 0.8rem;
      font-family: 'DM Sans', sans-serif;
    }

    /* Loading */
    .loading-state {
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; padding: 4rem 0; gap: 1rem;
    }
    .loading-text { color: var(--color-text-muted); font-size: 0.9rem; font-family: 'DM Sans', sans-serif; }

    /* Job grid */
    .job-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
      gap: 1rem; margin-bottom: 1.5rem;
    }

    .job-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 16px; padding: 1.25rem;
      cursor: pointer; transition: all 0.2s;
      display: flex; flex-direction: column; gap: 0.75rem;
    }
    .job-card:hover {
      border-color: #a5b4fc;
      box-shadow: 0 4px 20px rgba(99, 102, 241, 0.08);
      transform: translateY(-2px);
    }

    .card-header { display: flex; align-items: flex-start; gap: 0.75rem; }
    .company-avatar {
      width: 44px; height: 44px; border-radius: 12px;
      background: linear-gradient(135deg, #eef2ff, #e0e7ff);
      color: #6366f1; font-weight: 700; font-size: 1.1rem;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0; font-family: 'Sora', sans-serif;
    }
    .card-header-info { flex: 1; min-width: 0; }
    .job-title {
      font-size: 1rem; font-weight: 600;
      color: var(--color-text-primary);
      margin: 0; font-family: 'DM Sans', sans-serif;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .company-name {
      font-size: 0.82rem; color: var(--color-text-muted);
      margin: 0.15rem 0 0; font-family: 'DM Sans', sans-serif;
    }

    .card-meta {
      display: flex; flex-wrap: wrap; gap: 0.75rem;
    }
    .meta-item {
      display: inline-flex; align-items: center; gap: 0.25rem;
      font-size: 0.78rem; color: var(--color-text-muted);
      font-family: 'DM Sans', sans-serif;
    }
    .meta-icon { font-size: 16px; width: 16px; height: 16px; }

    .card-description {
      font-size: 0.82rem; color: var(--color-text-muted);
      line-height: 1.5; margin: 0;
      font-family: 'DM Sans', sans-serif;
      display: -webkit-box; -webkit-line-clamp: 2;
      -webkit-box-orient: vertical; overflow: hidden;
    }

    .card-footer {
      display: flex; align-items: center; justify-content: space-between;
      padding-top: 0.5rem; border-top: 1px solid var(--color-border);
      margin-top: auto;
    }
    .apply-btn {
      border-radius: 10px !important; font-size: 0.82rem; font-weight: 600;
      font-family: 'DM Sans', sans-serif;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important;
      display: flex; align-items: center; gap: 0.35rem;
      padding: 0 16px; height: 36px;
    }
    .apply-arrow {
      font-size: 16px; width: 16px; height: 16px;
      transition: transform 0.2s;
    }
    .apply-btn:hover .apply-arrow { transform: translateX(3px); }
    .applicant-count {
      display: inline-flex; align-items: center; gap: 0.25rem;
      font-size: 0.75rem; color: var(--color-text-muted);
      font-family: 'DM Sans', sans-serif;
    }
    .applicant-icon { font-size: 15px; width: 15px; height: 15px; }

    .paginator { margin-top: 0.5rem; }
  `],
})
export class JobSearchComponent implements OnInit {
  private readonly jobApi = inject(JobApiService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly jobs = signal<Job[]>([]);
  readonly totalCount = signal(0);
  readonly currentPage = signal(0);
  readonly loading = signal(false);
  readonly pageSize = 10;

  readonly filterForm = this.fb.group({
    keyword: [''],
    location: [''],
  });

  ngOnInit(): void {
    this.search(0);

    this.filterForm.valueChanges.pipe(
      debounceTime(400),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
      this.currentPage.set(0);
      this.search(0);
    });
  }

  hasActiveFilters(): boolean {
    return false;
  }

  clearFilters(): void {
    this.filterForm.patchValue({ keyword: '', location: '' });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage.set(event.pageIndex);
    this.search(event.pageIndex);
  }

  viewJob(id: string): void {
    this.router.navigate(['/seeker/jobs', id]);
  }

  private search(page: number): void {
    const v = this.filterForm.value;
    const params: JobSearchRequest = {
      q: v.keyword || undefined,
      location: v.location || undefined,
      page: page + 1,
      limit: this.pageSize,
    };
    this.loading.set(true);
    this.jobApi.search(params).subscribe({
      next: (result) => {
        this.jobs.set(result.items);
        this.totalCount.set(result.totalCount);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
