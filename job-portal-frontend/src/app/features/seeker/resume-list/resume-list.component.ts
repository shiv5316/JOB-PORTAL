import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
  ElementRef,
  ViewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ResumeApiService } from '@app/core/api/resume-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { Resume } from '@app/core/models';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '@app/shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '@app/shared/components/confirm-dialog/confirm-dialog.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-resume-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    PageHeaderComponent,
    EmptyStateComponent,
  ],
  template: `
    <app-page-header title="My Resumes">
      <div actions class="header-actions">
        <button mat-stroked-button color="primary" (click)="triggerUpload()" [disabled]="uploading()">
          <mat-icon>upload_file</mat-icon>
          {{ uploading() ? 'Uploading...' : 'Upload PDF' }}
        </button>
        <button mat-raised-button color="primary" (click)="createNew()">
          <mat-icon>add</mat-icon> Create New Resume
        </button>
        <!-- Hidden file input -->
        <input #fileInput type="file" accept="application/pdf,.pdf" style="display:none"
          (change)="onFileSelected($event)" />
      </div>
    </app-page-header>

    @if (loading()) {
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        @for (i of [1, 2, 3]; track i) {
          <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 flex flex-col gap-3 animate-pulse">
            <div class="h-5 bg-[var(--color-border)] rounded w-3/4"></div>
            <div class="h-3 bg-[var(--color-border)] rounded w-1/2"></div>
            <div class="flex items-center gap-2 mt-auto pt-2 border-t border-[var(--color-border)]">
              <div class="h-9 bg-[var(--color-border)] rounded flex-1"></div>
              <div class="h-9 bg-[var(--color-border)] rounded flex-1"></div>
              <div class="h-9 w-9 bg-[var(--color-border)] rounded"></div>
            </div>
          </div>
        }
      </div>
    } @else if (error()) {
      <div class="flex flex-col items-center gap-4 py-12 text-center">
        <mat-icon class="text-[var(--color-error)] text-5xl">error_outline</mat-icon>
        <p class="text-[var(--color-text-muted)]">Failed to load resumes. Please try again.</p>
        <button mat-raised-button color="primary" (click)="loadResumes()">
          <mat-icon>refresh</mat-icon> Retry
        </button>
      </div>
    } @else if (resumes().length === 0) {
      <app-empty-state
        title="No Resumes Yet"
        message="Create your first resume or upload a PDF."
        actionLabel="Create Your First Resume"
        actionRoute="/seeker/resumes/builder"
      />
    } @else {
      <div class="resume-grid">
        @for (resume of resumes(); track resume.id) {
          <div class="resume-card" [class.uploaded-card]="resume.isUploaded">
            <div class="resume-card-body">
              <div class="resume-title-row">
                <h3 class="resume-title">{{ resume.title }}</h3>
                @if (resume.isUploaded) {
                  <span class="upload-badge">
                    <mat-icon>upload_file</mat-icon> PDF
                  </span>
                }
              </div>
              <p class="resume-meta">
                {{ resume.isUploaded ? 'Uploaded PDF' : resume.templateId }}
                · Updated {{ resume.updatedAt | date:'mediumDate' }}
              </p>
            </div>
            <div class="resume-card-actions">
              @if (!resume.isUploaded) {
                <button mat-stroked-button (click)="edit(resume.id)" class="card-btn">
                  <mat-icon>edit</mat-icon>
                  Edit
                </button>
              }
              <button mat-stroked-button (click)="downloadPdf(resume)" [disabled]="downloadingId() === resume.id" class="card-btn">
                @if (downloadingId() === resume.id) {
                  <mat-icon>hourglass_empty</mat-icon> Generating...
                } @else {
                  <mat-icon>download</mat-icon> PDF
                }
              </button>
              <button mat-icon-button class="delete-btn" (click)="delete(resume)" title="Delete resume">
                <mat-icon>delete_outline</mat-icon>
              </button>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    .header-actions { display: flex; align-items: center; gap: 0.5rem; }

    .resume-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 1rem;
    }

    .resume-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 14px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      transition: box-shadow 0.2s, border-color 0.2s;
    }

    .resume-card:hover {
      border-color: #a5b4fc;
      box-shadow: 0 4px 16px rgba(99, 102, 241, 0.08);
    }

    .uploaded-card { border-color: #bbf7d0; }
    .uploaded-card:hover { border-color: #4ade80; }

    .resume-card-body { flex: 1; }

    .resume-title-row { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.3rem; }

    .resume-title {
      font-size: 0.95rem; font-weight: 600;
      color: var(--color-text-primary);
      margin: 0;
      font-family: 'Sora', sans-serif;
    }

    .upload-badge {
      display: inline-flex; align-items: center; gap: 0.2rem;
      padding: 0.1rem 0.5rem; border-radius: 20px;
      background: #dcfce7; color: #166534;
      font-size: 0.68rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
      flex-shrink: 0;
    }
    .upload-badge mat-icon { font-size: 13px; width: 13px; height: 13px; }

    .resume-meta {
      font-size: 0.78rem; color: var(--color-text-muted);
      margin: 0; font-family: 'DM Sans', sans-serif;
    }

    .resume-card-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--color-border);
    }

    .card-btn {
      flex: 1;
      height: 36px !important;
      border-radius: 9px !important;
      font-size: 0.8rem !important;
      font-family: 'DM Sans', sans-serif;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 0.3rem;
    }

    .card-btn mat-icon {
      font-size: 16px; width: 16px; height: 16px;
    }

    .delete-btn {
      width: 36px !important;
      height: 36px !important;
      flex-shrink: 0;
      color: var(--color-text-muted) !important;
      border-radius: 9px !important;
    }

    .delete-btn:hover {
      color: #dc2626 !important;
      background: #fef2f2 !important;
    }

    .delete-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `],
})
export class ResumeListComponent implements OnInit {
  private readonly resumeApi = inject(ResumeApiService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  readonly resumes = signal<Resume[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly downloadingId = signal<string | null>(null);
  readonly uploading = signal(false);

  ngOnInit(): void {
    this.loadResumes();
  }

  createNew(): void {
    this.router.navigate(['/seeker/resumes/builder']);
  }

  edit(id: string): void {
    this.router.navigate(['/seeker/resumes/builder', id]);
  }

  triggerUpload(): void {
    this.fileInput.nativeElement.value = '';
    this.fileInput.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    // Use filename (without .pdf) as the default title
    const defaultTitle = file.name.replace(/\.pdf$/i, '').trim() || 'My Resume';
    const title = prompt('Enter a title for this resume:', defaultTitle);
    if (!title?.trim()) return;

    this.uploading.set(true);
    this.resumeApi.uploadPdf(title.trim(), file).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.uploading.set(false);
        this.toast.success('Resume uploaded successfully!');
        this.loadResumes();
      },
      error: (err: HttpErrorResponse) => {
        this.uploading.set(false);
        const msg = err.error?.error ?? err.error?.message;
        this.toast.error(msg ?? 'Failed to upload resume. Only PDF files up to 10MB are allowed.');
      },
    });
  }

  loadResumes(): void {
    this.loading.set(true);
    this.error.set(false);
    this.resumeApi.getMy().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: resumes => {
        this.resumes.set(resumes);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set(true);
      },
    });
  }

  downloadPdf(resume: Resume): void {
    this.downloadingId.set(resume.id);
    // Use the uploaded file download endpoint if it's an uploaded PDF
    const req = resume.isUploaded
      ? this.resumeApi.downloadUploaded(resume.id)
      : this.resumeApi.downloadPdf(resume.id);

    req.subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${resume.title}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        this.downloadingId.set(null);
      },
      error: (err: HttpErrorResponse) => {
        this.downloadingId.set(null);
        if (err.status === 403) {
          this.toast.error('Access Denied');
        } else {
          this.toast.error('Failed to download PDF');
        }
      },
    });
  }

  delete(resume: Resume): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Resume',
        message: `Are you sure you want to delete "${resume.title}"? This cannot be undone.`,
        confirmLabel: 'Delete',
      },
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.resumeApi.delete(resume.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.resumes.update(list => list.filter(r => r.id !== resume.id));
          this.toast.success('Resume deleted.');
        },
        error: () => this.toast.error('Failed to delete resume.'),
      });
    });
  }
}
