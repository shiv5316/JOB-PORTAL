import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { AuthApiService } from '@app/core/api/auth-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { UserProfile } from '@app/core/models';

@Component({
  selector: 'app-seeker-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    PageHeaderComponent,
  ],
  template: `
    <app-page-header title="My Profile" />

    @if (loading()) {
      <div class="space-y-4">
        @for (i of [1, 2, 3]; track i) {
          <div class="skeleton h-16"></div>
        }
      </div>
    } @else if (profile()) {
      <div class="profile-wrap">

        <!-- Avatar + name card -->
        <div class="card avatar-card">
          <div class="avatar">{{ initials() }}</div>
          <div class="avatar-info">
            <p class="display-name">{{ profile()!.displayName || profile()!.email }}</p>
            <p class="role-badge">Job Seeker</p>
            <p class="joined">Member since {{ profile()!.createdAt | date:'mediumDate' }}</p>
          </div>
          <div class="verified-badge" [class.verified]="profile()!.emailVerified">
            <mat-icon>{{ profile()!.emailVerified ? 'verified' : 'pending' }}</mat-icon>
            {{ profile()!.emailVerified ? 'Email Verified' : 'Email Unverified' }}
          </div>
        </div>

        <!-- Account info (read-only) -->
        <div class="card">
          <h3 class="section-title">
            <mat-icon class="section-icon">info</mat-icon>
            Account Details
          </h3>
          <div class="info-grid">
            <div class="info-row">
              <span class="info-label">Email</span>
              <span class="info-value">{{ profile()!.email }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">User ID</span>
              <span class="info-value mono">{{ profile()!.id }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Account Status</span>
              <span class="info-value">
                <span class="status-chip" [class.active]="profile()!.emailVerified">
                  {{ profile()!.emailVerified ? 'Active' : 'Pending Verification' }}
                </span>
              </span>
            </div>
          </div>
        </div>

        <!-- Edit display name -->
        <div class="card">
          <h3 class="section-title">
            <mat-icon class="section-icon">edit</mat-icon>
            Edit Profile
          </h3>
          <form [formGroup]="form" (ngSubmit)="save()" class="form-body">
            <mat-form-field appearance="outline" class="w-full">
              <mat-label>Display Name</mat-label>
              <input matInput formControlName="displayName" placeholder="Your full name" />
              @if (form.controls.displayName.invalid && form.controls.displayName.touched) {
                <mat-error>Display name is required.</mat-error>
              }
            </mat-form-field>
            <div class="form-actions">
              <button mat-raised-button color="primary" type="submit" [disabled]="saving() || form.invalid">
                @if (saving()) { Saving... } @else { Save Changes }
              </button>
            </div>
          </form>
        </div>

      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    .profile-wrap { display: flex; flex-direction: column; gap: 1rem; max-width: 640px; }

    .card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 16px;
      padding: 1.5rem;
    }

    /* Skeleton */
    .space-y-4 { display: flex; flex-direction: column; gap: 1rem; max-width: 640px; }
    .skeleton { border-radius: 12px; background: var(--color-surface-raised); animation: pulse 1.5s infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }

    /* Avatar card */
    .avatar-card { display: flex; align-items: center; gap: 1.25rem; flex-wrap: wrap; }
    .avatar {
      width: 64px; height: 64px; border-radius: 50%; flex-shrink: 0;
      background: linear-gradient(135deg, #6366f1, #7c3aed);
      color: white; display: flex; align-items: center; justify-content: center;
      font-size: 1.4rem; font-weight: 700; font-family: 'Sora', sans-serif;
    }
    .avatar-info { flex: 1; min-width: 0; }
    .display-name { font-size: 1.1rem; font-weight: 600; color: var(--color-text-primary); margin: 0; font-family: 'Sora', sans-serif; }
    .role-badge {
      display: inline-block; margin: 0.25rem 0;
      padding: 0.15rem 0.6rem; border-radius: 20px;
      background: #eef2ff; color: #6366f1;
      font-size: 0.72rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
    }
    .joined { font-size: 0.78rem; color: var(--color-text-muted); margin: 0; font-family: 'DM Sans', sans-serif; }
    .verified-badge {
      display: flex; align-items: center; gap: 0.3rem;
      font-size: 0.78rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
      color: var(--color-text-muted);
    }
    .verified-badge mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .verified-badge.verified { color: #16a34a; }
    .verified-badge.verified mat-icon { color: #16a34a; }

    /* Section title */
    .section-title {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 0.95rem; font-weight: 600; color: var(--color-text-primary);
      margin: 0 0 1rem; font-family: 'Sora', sans-serif;
    }
    .section-icon { font-size: 20px; width: 20px; height: 20px; color: #6366f1; }

    /* Info grid */
    .info-grid { display: flex; flex-direction: column; gap: 0.75rem; }
    .info-row { display: flex; align-items: center; gap: 1rem; }
    .info-label { font-size: 0.78rem; font-weight: 600; color: var(--color-text-muted); width: 120px; flex-shrink: 0; font-family: 'DM Sans', sans-serif; }
    .info-value { font-size: 0.875rem; color: var(--color-text-primary); font-family: 'DM Sans', sans-serif; }
    .mono { font-family: monospace; font-size: 0.78rem; color: var(--color-text-muted); }

    /* Status chip */
    .status-chip {
      display: inline-block; padding: 0.15rem 0.6rem; border-radius: 20px;
      font-size: 0.72rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
      background: #fef9c3; color: #854d0e;
    }
    .status-chip.active { background: #dcfce7; color: #166534; }

    /* Form */
    .form-body { display: flex; flex-direction: column; gap: 1rem; }
    .w-full { width: 100%; }
    .form-actions { display: flex; justify-content: flex-end; }
  `],
})
export class SeekerProfileComponent implements OnInit {
  private readonly authApi = inject(AuthApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly profile = signal<UserProfile | null>(null);

  readonly form = this.fb.group({
    displayName: ['', Validators.required],
  });

  readonly initials = () => {
    const p = this.profile();
    if (!p) return '?';
    const name = p.displayName || p.email;
    return name.split(/[\s@]/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  };

  ngOnInit(): void {
    this.authApi.getProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.form.patchValue({ displayName: profile.displayName ?? '' });
        this.loading.set(false);
      },
      error: () => {
        this.toast.error('Failed to load profile.');
        this.loading.set(false);
      },
    });
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.authApi.updateProfile(this.form.value.displayName!).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.profile.update(p => p ? { ...p, displayName: this.form.value.displayName! } : p);
        this.saving.set(false);
        this.toast.success('Profile updated!');
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.toast.error(err.error?.error ?? 'Failed to update profile.');
      },
    });
  }
}
