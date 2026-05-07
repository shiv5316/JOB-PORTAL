import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators, ValidatorFn, AbstractControl, ValidationErrors } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { JobApiService } from '@app/core/api/job-api.service';
import { CompanyApiService } from '@app/core/api/company-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { Job, Company, CreateJobRequest, UpdateJobRequest } from '@app/core/models';

export function salaryRangeValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const min = group.get('salaryMin')?.value;
    const max = group.get('salaryMax')?.value;
    if (min != null && max != null && min > max) return { salaryRange: true };
    return null;
  };
}

@Component({
  selector: 'app-job-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, MatButtonModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule, PageHeaderComponent,
  ],
  templateUrl: './job-form.component.html',
  styleUrl: './job-form.component.scss',
})
export class JobFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly jobApi = inject(JobApiService);
  private readonly companyApi = inject(CompanyApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly jobId = signal<string | null>(null);
  readonly step = signal<1 | 2>(1);
  readonly loadingJob = signal(false);
  readonly loadingCompanies = signal(false);
  readonly creatingCompany = signal(false);
  readonly submitting = signal(false);
  readonly formError = signal<string | null>(null);
  readonly companyError = signal<string | null>(null);
  readonly myCompanies = signal<Company[]>([]);
  readonly selectedCompany = signal<Company | null>(null);

  readonly companyForm = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    industry: [''],
    location: [''],
    website: [''],
  });

  readonly jobForm = this.fb.group({
    title: ['', Validators.required],
    description: ['', Validators.required],
    location: ['', Validators.required],
    jobType: ['', Validators.required],
    salaryMin: [null as number | null],
    salaryMax: [null as number | null],
  }, { validators: salaryRangeValidator() });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.jobId.set(id);
      this.loadingJob.set(true);
      this.jobApi.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (job: Job) => {
          this.jobForm.patchValue({
            title: job.title, description: job.description,
            location: job.location, jobType: job.jobType,
            salaryMin: job.salaryMin ?? null, salaryMax: job.salaryMax ?? null,
          });
          this.loadingJob.set(false);
        },
        error: () => this.loadingJob.set(false),
      });
    } else {
      this.loadingCompanies.set(true);
      this.companyApi.getMy().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (companies: Company[]) => { this.myCompanies.set(companies); this.loadingCompanies.set(false); },
        error: () => this.loadingCompanies.set(false),
      });
    }
  }

  selectCompany(company: Company): void { this.selectedCompany.set(company); }
  goToStep2(): void { this.step.set(2); }

  createAndContinue(): void {
    if (this.companyForm.invalid) { this.companyForm.markAllAsTouched(); return; }
    this.companyError.set(null);
    this.creatingCompany.set(true);
    const raw = this.companyForm.getRawValue();
    this.companyApi.create({
      name: raw.name!,
      description: raw.description || undefined,
      industry: raw.industry || undefined,
      location: raw.location || undefined,
      website: raw.website || undefined,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (company: Company) => {
        this.selectedCompany.set(company);
        this.myCompanies.update((list: Company[]) => [company, ...list]);
        this.creatingCompany.set(false);
        this.step.set(2);
        this.toast.success('Company created!');
      },
      error: (err: HttpErrorResponse) => {
        this.companyError.set(err.status === 409 ? 'A company with this name already exists.' : 'Failed to create company.');
        this.creatingCompany.set(false);
      },
    });
  }

  submitJob(): void {
    if (this.jobForm.invalid) { this.jobForm.markAllAsTouched(); return; }
    this.formError.set(null);
    this.submitting.set(true);
    const raw = this.jobForm.getRawValue();
    const id = this.jobId();
    if (id) {
      const payload: UpdateJobRequest = {
        title: raw.title ?? undefined, description: raw.description ?? undefined,
        location: raw.location ?? undefined, jobType: (raw.jobType as Job['jobType']) ?? undefined,
        salaryMin: raw.salaryMin ?? undefined, salaryMax: raw.salaryMax ?? undefined,
      };
      this.jobApi.update(id, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.toast.success('Job updated.'); this.router.navigate(['/recruiter/jobs']); },
        error: (err: HttpErrorResponse) => {
          this.formError.set(err.status === 403 ? 'Not authorized.' : 'Failed to update job.');
          this.submitting.set(false);
        },
      });
    } else {
      const payload: CreateJobRequest = {
        companyId: this.selectedCompany()!.id,
        title: raw.title!, description: raw.description!,
        location: raw.location!, jobType: raw.jobType as Job['jobType'],
        salaryMin: raw.salaryMin ?? undefined, salaryMax: raw.salaryMax ?? undefined,
      };
      this.jobApi.create(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.toast.success('Job posted! Pending admin review.'); this.router.navigate(['/recruiter/jobs']); },
        error: (err: HttpErrorResponse) => {
          this.formError.set(err.status === 403 ? 'Not authorized for this company.' : 'Failed to post job.');
          this.submitting.set(false);
        },
      });
    }
  }

  discard(): void { this.router.navigate(['/recruiter/jobs']); }
}