import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatStepperModule } from '@angular/material/stepper';
import { MatIconModule } from '@angular/material/icon';
import { ResumeApiService } from '@app/core/api/resume-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { Resume, ResumeTemplate } from '@app/core/models';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';

const TEMPLATES: { id: ResumeTemplate; label: string; icon: string }[] = [
  { id: 'Classic', label: 'Classic', icon: '📄' },
  { id: 'Modern', label: 'Modern', icon: '✨' },
  { id: 'Minimal', label: 'Minimal', icon: '⬜' },
  { id: 'Creative', label: 'Creative', icon: '🎨' },
];

const TEMPLATE_ICONS: Record<ResumeTemplate, string> = {
  Classic: '📄',
  Modern: '✨',
  Minimal: '⬜',
  Creative: '🎨',
};

@Component({
  selector: 'app-resume-builder',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatStepperModule,
    MatIconModule,
    PageHeaderComponent,
  ],
  template: `
    <app-page-header [title]="resumeId() ? 'Edit Resume' : 'Build Resume'" />

    <mat-stepper linear #stepper class="rounded-xl border border-[var(--color-border)]">

      <!-- Step 1: Basics -->
      <mat-step [stepControl]="basicsForm" label="Basics">
        <form [formGroup]="basicsForm" class="p-6 space-y-4">
          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Resume Title</mat-label>
            <input matInput formControlName="title" placeholder="e.g. Senior Frontend Developer" />
            @if (basicsForm.controls.title.invalid && basicsForm.controls.title.touched) {
              <mat-error>Title is required.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Professional Summary</mat-label>
            <textarea matInput formControlName="summary" rows="5"
              placeholder="Write a brief professional summary..."></textarea>
            @if (basicsForm.controls.summary.invalid && basicsForm.controls.summary.touched) {
              <mat-error>Summary is required.</mat-error>
            }
          </mat-form-field>

          <!-- Template Selection -->
          <div>
            <p class="text-sm font-medium text-[var(--color-text-primary)] mb-3">Choose Template</p>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
              @for (tpl of templates(); track tpl.id) {
                <div
                  (click)="selectTemplate(tpl.id)"
                  [class.ring-2]="basicsForm.value.template === tpl.id"
                  [class.ring-[var(--color-accent)]]="basicsForm.value.template === tpl.id"
                  class="cursor-pointer rounded-xl border border-[var(--color-border)] p-4 text-center hover:border-[var(--color-accent)] transition-all">
                  <div class="text-2xl mb-2">{{ tpl.icon }}</div>
                  <p class="text-sm font-medium text-[var(--color-text-primary)]">{{ tpl.label }}</p>
                </div>
              }
            </div>
          </div>

          <div class="flex justify-end pt-2">
            <button mat-raised-button color="primary" matStepperNext>Next</button>
          </div>
        </form>
      </mat-step>

      <!-- Step 2: Education -->
      <mat-step [stepControl]="educationForm" label="Education">
        <div class="p-6 space-y-4">
          <form [formGroup]="educationForm">
            @for (edu of educationArray.controls; track $index) {
              <div [formGroup]="$any(edu)" class="rounded-xl border border-[var(--color-border)] p-4 space-y-3">
                <div class="flex justify-between items-center">
                  <p class="font-medium text-[var(--color-text-primary)]">Education #{{ $index + 1 }}</p>
                  <button mat-icon-button color="warn" type="button" (click)="removeEducation($index)">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Institution</mat-label>
                    <input matInput formControlName="institution" />
                    @if ($any(edu).controls.institution.invalid && $any(edu).controls.institution.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Degree</mat-label>
                    <input matInput formControlName="degree" />
                    @if ($any(edu).controls.degree.invalid && $any(edu).controls.degree.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Field of Study</mat-label>
                    <input matInput formControlName="fieldOfStudy" />
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Start Date</mat-label>
                    <input matInput formControlName="startDate" placeholder="YYYY-MM" />
                    @if ($any(edu).controls.startDate.invalid && $any(edu).controls.startDate.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  @if (!$any(edu).value.isPresent) {
                    <mat-form-field appearance="outline" class="w-full">
                      <mat-label>End Date</mat-label>
                      <input matInput formControlName="endDate" placeholder="YYYY-MM" />
                    </mat-form-field>
                  }
                </div>
                <mat-checkbox formControlName="isPresent">Currently Studying Here</mat-checkbox>
              </div>
            }
          </form>
          <button mat-stroked-button color="primary" (click)="addEducation()">
            <mat-icon>add</mat-icon> Add Education
          </button>
          <div class="flex justify-between pt-2">
            <button mat-stroked-button matStepperPrevious>Back</button>
            <button mat-raised-button color="primary" matStepperNext>Next</button>
          </div>
        </div>
      </mat-step>

      <!-- Step 3: Experience -->
      <mat-step [stepControl]="experienceForm" label="Experience">
        <div class="p-6 space-y-4">
          <form [formGroup]="experienceForm">
            @for (exp of experienceArray.controls; track $index) {
              <div [formGroup]="$any(exp)" class="rounded-xl border border-[var(--color-border)] p-4 space-y-3">
                <div class="flex justify-between items-center">
                  <p class="font-medium text-[var(--color-text-primary)]">Experience #{{ $index + 1 }}</p>
                  <button mat-icon-button color="warn" type="button" (click)="removeExperience($index)">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Company</mat-label>
                    <input matInput formControlName="company" />
                    @if ($any(exp).controls.company.invalid && $any(exp).controls.company.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Job Title</mat-label>
                    <input matInput formControlName="jobTitle" />
                    @if ($any(exp).controls.jobTitle.invalid && $any(exp).controls.jobTitle.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Start Date</mat-label>
                    <input matInput formControlName="startDate" placeholder="YYYY-MM" />
                    @if ($any(exp).controls.startDate.invalid && $any(exp).controls.startDate.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  @if (!$any(exp).value.isCurrent) {
                    <mat-form-field appearance="outline" class="w-full">
                      <mat-label>End Date</mat-label>
                      <input matInput formControlName="endDate" placeholder="YYYY-MM" />
                    </mat-form-field>
                  }
                </div>
                <mat-form-field appearance="outline" class="w-full">
                  <mat-label>Description</mat-label>
                  <textarea matInput formControlName="description" rows="3"></textarea>
                </mat-form-field>
                <mat-checkbox formControlName="isCurrent">Current Role</mat-checkbox>
              </div>
            }
          </form>
          <button mat-stroked-button color="primary" (click)="addExperience()">
            <mat-icon>add</mat-icon> Add Experience
          </button>
          <div class="flex justify-between pt-2">
            <button mat-stroked-button matStepperPrevious>Back</button>
            <button mat-raised-button color="primary" matStepperNext>Next</button>
          </div>
        </div>
      </mat-step>

      <!-- Step 4: Skills & Projects -->
      <mat-step [stepControl]="skillsForm" label="Skills & Projects">
        <div class="p-6 space-y-6">
          <!-- Skills -->
          <div>
            <h3 class="font-semibold text-[var(--color-text-primary)] mb-3">Skills</h3>
            <form [formGroup]="skillsForm">
              <div class="space-y-3">
                @for (skill of skillsArray.controls; track $index) {
                  <div [formGroup]="$any(skill)" class="flex items-center gap-3">
                    <mat-form-field appearance="outline" class="flex-1">
                      <mat-label>Skill Name</mat-label>
                      <input matInput formControlName="name" />
                      @if ($any(skill).controls.name.invalid && $any(skill).controls.name.touched) {
                        <mat-error>Required</mat-error>
                      }
                    </mat-form-field>
                    <mat-form-field appearance="outline" class="w-40">
                      <mat-label>Level</mat-label>
                      <mat-select formControlName="level">
                        <mat-option value="Beginner">Beginner</mat-option>
                        <mat-option value="Intermediate">Intermediate</mat-option>
                        <mat-option value="Expert">Expert</mat-option>
                      </mat-select>
                    </mat-form-field>
                    <button mat-icon-button color="warn" type="button" (click)="removeSkill($index)">
                      <mat-icon>delete</mat-icon>
                    </button>
                  </div>
                }
              </div>
            </form>
            <button mat-stroked-button color="primary" (click)="addSkill()">
              <mat-icon>add</mat-icon> Add Skill
            </button>
          </div>

          <!-- Projects -->
          <div>
            <h3 class="font-semibold text-[var(--color-text-primary)] mb-3">Projects</h3>
            <form [formGroup]="projectsForm">
              <div class="space-y-3">
                @for (proj of projectsArray.controls; track $index) {
                  <div [formGroup]="$any(proj)" class="rounded-xl border border-[var(--color-border)] p-4 space-y-3">
                    <div class="flex justify-between items-center">
                      <p class="font-medium text-[var(--color-text-primary)]">Project #{{ $index + 1 }}</p>
                      <button mat-icon-button color="warn" type="button" (click)="removeProject($index)">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                    <mat-form-field appearance="outline" class="w-full">
                      <mat-label>Project Name</mat-label>
                      <input matInput formControlName="name" />
                      @if ($any(proj).controls.name.invalid && $any(proj).controls.name.touched) {
                        <mat-error>Required</mat-error>
                      }
                    </mat-form-field>
                    <mat-form-field appearance="outline" class="w-full">
                      <mat-label>Description</mat-label>
                      <textarea matInput formControlName="description" rows="2"></textarea>
                    </mat-form-field>
                    <mat-form-field appearance="outline" class="w-full">
                      <mat-label>URL</mat-label>
                      <input matInput formControlName="url" placeholder="https://..." />
                    </mat-form-field>
                  </div>
                }
              </div>
            </form>
            <button mat-stroked-button color="primary" (click)="addProject()">
              <mat-icon>add</mat-icon> Add Project
            </button>
          </div>

          <div class="flex justify-between pt-2">
            <button mat-stroked-button matStepperPrevious>Back</button>
            <button mat-raised-button color="primary" matStepperNext>Next</button>
          </div>
        </div>
      </mat-step>

      <!-- Step 5: Certifications -->
      <mat-step [stepControl]="certificationsForm" label="Certifications">
        <div class="p-6 space-y-4">
          <form [formGroup]="certificationsForm">
            @for (cert of certificationsArray.controls; track $index) {
              <div [formGroup]="$any(cert)" class="rounded-xl border border-[var(--color-border)] p-4 space-y-3">
                <div class="flex justify-between items-center">
                  <p class="font-medium text-[var(--color-text-primary)]">Certification #{{ $index + 1 }}</p>
                  <button mat-icon-button color="warn" type="button" (click)="removeCertification($index)">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Certification Name</mat-label>
                    <input matInput formControlName="name" />
                    @if ($any(cert).controls.name.invalid && $any(cert).controls.name.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Issuer</mat-label>
                    <input matInput formControlName="issuer" />
                    @if ($any(cert).controls.issuer.invalid && $any(cert).controls.issuer.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Issue Date</mat-label>
                    <input matInput formControlName="issueDate" placeholder="YYYY-MM-DD" />
                    @if ($any(cert).controls.issueDate.invalid && $any(cert).controls.issueDate.touched) {
                      <mat-error>Required</mat-error>
                    }
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full">
                    <mat-label>Expiry Date (optional)</mat-label>
                    <input matInput formControlName="expiryDate" placeholder="YYYY-MM-DD" />
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="w-full md:col-span-2">
                    <mat-label>URL (optional)</mat-label>
                    <input matInput formControlName="url" placeholder="https://..." />
                  </mat-form-field>
                </div>
              </div>
            }
          </form>
          <button mat-stroked-button color="primary" (click)="addCertification()">
            <mat-icon>add</mat-icon> Add Certification
          </button>
          <div class="flex justify-between pt-2">
            <button mat-stroked-button matStepperPrevious>Back</button>
            <button mat-raised-button color="primary" matStepperNext>Next</button>
          </div>
        </div>
      </mat-step>

      <!-- Step 6: Preview & Save -->
      <mat-step label="Preview & Save">
        <div class="p-6 space-y-6">
          <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4">
            <h2 class="text-xl font-bold text-[var(--color-text-primary)]">{{ basicsForm.value.title }}</h2>
            <p class="text-sm text-[var(--color-text-muted)]">Template: {{ getTemplateLabel(basicsForm.value.template) }}</p>
            <p class="text-[var(--color-text-primary)]">{{ basicsForm.value.summary }}</p>

            @if (educationArray.length > 0) {
              <div>
                <h3 class="font-semibold text-[var(--color-text-primary)] mb-2">Education</h3>
                @for (edu of educationArray.value; track $index) {
                  <div class="text-sm text-[var(--color-text-muted)] mb-1">
                    {{ edu.degree }} at {{ edu.institution }} ({{ edu.startDate }} – {{ edu.isPresent ? 'Present' : edu.endDate }})
                  </div>
                }
              </div>
            }

            @if (experienceArray.length > 0) {
              <div>
                <h3 class="font-semibold text-[var(--color-text-primary)] mb-2">Experience</h3>
                @for (exp of experienceArray.value; track $index) {
                  <div class="text-sm text-[var(--color-text-muted)] mb-1">
                    {{ exp.jobTitle }} at {{ exp.company }} ({{ exp.startDate }} – {{ exp.isCurrent ? 'Present' : exp.endDate }})
                  </div>
                }
              </div>
            }

            @if (skillsArray.length > 0) {
              <div>
                <h3 class="font-semibold text-[var(--color-text-primary)] mb-2">Skills</h3>
                <div class="flex flex-wrap gap-2">
                  @for (skill of skillsArray.value; track $index) {
                    <span class="px-2 py-1 rounded-full bg-[var(--color-surface-raised)] text-xs text-[var(--color-text-primary)]">
                      {{ skill.name }} ({{ skill.level }})
                    </span>
                  }
                </div>
              </div>
            }

            @if (projectsArray.length > 0) {
              <div>
                <h3 class="font-semibold text-[var(--color-text-primary)] mb-2">Projects</h3>
                @for (proj of projectsArray.value; track $index) {
                  <div class="text-sm text-[var(--color-text-muted)] mb-1">
                    {{ proj.name }}@if (proj.url) { — <a [href]="proj.url" target="_blank" class="text-[var(--color-accent)]">{{ proj.url }}</a> }
                  </div>
                }
              </div>
            }

            @if (certificationsArray.length > 0) {
              <div>
                <h3 class="font-semibold text-[var(--color-text-primary)] mb-2">Certifications</h3>
                @for (cert of certificationsArray.value; track $index) {
                  <div class="text-sm text-[var(--color-text-muted)] mb-1">
                    {{ cert.name }} — {{ cert.issuer }} ({{ cert.issueDate }}@if (cert.expiryDate) { – {{ cert.expiryDate }} })
                    @if (cert.url) { — <a [href]="cert.url" target="_blank" class="text-[var(--color-accent)]">{{ cert.url }}</a> }
                  </div>
                }
              </div>
            }
          </div>

          <div class="flex justify-between pt-2">
            <button mat-stroked-button matStepperPrevious>Back</button>
            <button mat-raised-button color="primary" (click)="save()" [disabled]="saving()">
              {{ saving() ? 'Saving...' : 'Save Resume' }}
            </button>
          </div>
        </div>
      </mat-step>

    </mat-stepper>
  `,
})
export class ResumeBuilderComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly resumeApi = inject(ResumeApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly resumeId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly templates = signal(TEMPLATES);

  // Step 1
  readonly basicsForm = this.fb.group({
    title: ['', Validators.required],
    summary: ['', Validators.required],
    template: ['Classic' as ResumeTemplate],
  });

  // Step 2
  readonly educationForm = this.fb.group({ entries: this.fb.array([]) });
  get educationArray(): FormArray { return this.educationForm.get('entries') as FormArray; }

  // Step 3
  readonly experienceForm = this.fb.group({ entries: this.fb.array([]) });
  get experienceArray(): FormArray { return this.experienceForm.get('entries') as FormArray; }

  // Step 4
  readonly skillsForm = this.fb.group({ skills: this.fb.array([]) });
  get skillsArray(): FormArray { return this.skillsForm.get('skills') as FormArray; }

  readonly projectsForm = this.fb.group({ projects: this.fb.array([]) });
  get projectsArray(): FormArray { return this.projectsForm.get('projects') as FormArray; }

  // Step 5
  readonly certificationsForm = this.fb.group({ certifications: this.fb.array([]) });
  get certificationsArray(): FormArray { return this.certificationsForm.get('certifications') as FormArray; }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.resumeId.set(id);
      this.resumeApi.getById(id).subscribe(resume => this.populateForm(resume));
    }

    this.resumeApi.getTemplates().subscribe({
      next: (results) => {
        const mapped = results.map(t => ({
          id: t,
          label: t,
          icon: TEMPLATE_ICONS[t] ?? '📄',
        }));
        this.templates.set(mapped);
      },
      error: () => {
        this.toast.warning('Could not load templates, using defaults.');
      },
    });
  }

  selectTemplate(tpl: ResumeTemplate): void {
    this.basicsForm.patchValue({ template: tpl });
  }

  getTemplateLabel(tpl: string | null | undefined): string {
    if (!tpl) return '';
    const found = TEMPLATES.find(t => t.id === tpl);
    return found ? `${found.icon} ${found.label}` : tpl;
  }

  addEducation(): void {
    this.educationArray.push(this.fb.group({
      institution: ['', Validators.required],
      degree: ['', Validators.required],
      fieldOfStudy: [''],
      startDate: ['', Validators.required],
      endDate: [''],
      isPresent: [false],
    }));
  }

  removeEducation(i: number): void { this.educationArray.removeAt(i); }

  addExperience(): void {
    this.experienceArray.push(this.fb.group({
      company: ['', Validators.required],
      jobTitle: ['', Validators.required],
      description: [''],
      startDate: ['', Validators.required],
      endDate: [''],
      isCurrent: [false],
    }));
  }

  removeExperience(i: number): void { this.experienceArray.removeAt(i); }

  addSkill(): void {
    this.skillsArray.push(this.fb.group({
      name: ['', Validators.required],
      level: ['Intermediate'],
    }));
  }

  removeSkill(i: number): void { this.skillsArray.removeAt(i); }

  addProject(): void {
    this.projectsArray.push(this.fb.group({
      name: ['', Validators.required],
      description: [''],
      url: [''],
    }));
  }

  removeProject(i: number): void { this.projectsArray.removeAt(i); }

  addCertification(): void {
    this.certificationsArray.push(this.fb.group({
      name: ['', Validators.required],
      issuer: ['', Validators.required],
      issueDate: ['', Validators.required],
      expiryDate: [''],
      url: [''],
    }));
  }

  removeCertification(i: number): void { this.certificationsArray.removeAt(i); }

  save(): void {
    // Convert any date string to full ISO format the .NET DateTime binder accepts
    const toDate = (val: string | undefined | null): string | undefined => {
      if (!val || val.trim() === '') return undefined;
      const v = val.trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v;          // already YYYY-MM-DD[...]
      if (/^\d{4}-\d{2}$/.test(v)) return `${v}-01`;        // YYYY-MM → YYYY-MM-01
      if (/^\d{4}$/.test(v)) return `${v}-01-01`;           // YYYY → YYYY-01-01
      return undefined;
    };

    // Required date — fall back to today if blank (prevents 400 on non-nullable DateTime)
    const toRequiredDate = (val: string | undefined | null): string => {
      return toDate(val) ?? new Date().toISOString().split('T')[0];
    };

    const payload = {
      title: this.basicsForm.value.title!,
      summary: this.basicsForm.value.summary ?? '',
      templateId: this.basicsForm.value.template as string || 'Classic',
      educations: this.educationArray.value.map((e: any) => ({
        institution: e.institution,
        degree: e.degree,
        fieldOfStudy: e.fieldOfStudy || undefined,
        startDate: toRequiredDate(e.startDate),
        endDate: e.isPresent ? undefined : toDate(e.endDate),
      })),
      experiences: this.experienceArray.value.map((e: any) => ({
        company: e.company,
        jobTitle: e.jobTitle,
        description: e.description || undefined,
        startDate: toRequiredDate(e.startDate),
        endDate: e.isCurrent ? undefined : toDate(e.endDate),
        isCurrentRole: !!e.isCurrent,
      })),
      skills: this.skillsArray.value.map((s: any) => ({
        name: s.name,
        level: s.level || 'Intermediate',
      })),
      projects: this.projectsArray.value.map((p: any) => ({
        name: p.name,
        description: p.description || undefined,
        url: p.url || undefined,
      })),
      certifications: this.certificationsArray.length > 0
        ? JSON.stringify(this.certificationsArray.value.map((c: any) => ({
            name: c.name,
            issuer: c.issuer,
            issueDate: c.issueDate,
            expiryDate: c.expiryDate || undefined,
            url: c.url || undefined,
          })))
        : undefined,
    };

    this.saving.set(true);
    const id = this.resumeId();
    const req = id ? this.resumeApi.update(id, payload as any) : this.resumeApi.create(payload as any);
    req.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(id ? 'Resume updated successfully!' : 'Resume created successfully!');
        this.router.navigate(['/seeker/resumes']);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const msg = err.error?.error ?? err.error?.message ?? err.error?.title;
        if (err.status === 400) {
          this.toast.error(msg ?? 'Validation error. Please check your inputs.');
        } else if (err.status === 401) {
          this.toast.error('Session expired. Please sign in again.');
        } else if (id && err.status === 403) {
          this.toast.error('Access Denied. You cannot edit this resume.');
        } else if (id && err.status === 404) {
          this.toast.error('Resume not found.');
          this.router.navigate(['/seeker/resumes']);
        } else {
          this.toast.error(msg ?? 'Failed to save resume. Please try again.');
        }
      },
    });
  }

  private populateForm(resume: Resume): void {
    this.basicsForm.patchValue({
      title: resume.title,
      summary: resume.summary,
      template: resume.templateId as ResumeTemplate,
    });

    resume.educations?.forEach(e => {
      this.educationArray.push(this.fb.group({
        institution: [e.institution, Validators.required],
        degree: [e.degree, Validators.required],
        fieldOfStudy: [e.fieldOfStudy ?? ''],
        startDate: [e.startDate, Validators.required],
        endDate: [e.endDate ?? ''],
        isPresent: [!e.endDate],
      }));
    });

    resume.experiences?.forEach(e => {
      this.experienceArray.push(this.fb.group({
        company: [e.company, Validators.required],
        jobTitle: [e.jobTitle, Validators.required],
        description: [e.description ?? ''],
        startDate: [e.startDate, Validators.required],
        endDate: [e.endDate ?? ''],
        isCurrent: [!e.endDate],
      }));
    });

    resume.skills?.forEach(s => {
      this.skillsArray.push(this.fb.group({
        name: [s.name, Validators.required],
        level: [s.level],
      }));
    });

    resume.projects?.forEach(p => {
      this.projectsArray.push(this.fb.group({
        name: [p.name, Validators.required],
        description: [p.description ?? ''],
        url: [p.url ?? ''],
      }));
    });

    // certifications is a JSON string in backend — parse it if present
    const certs = resume.certifications
      ? (() => { try { return JSON.parse(resume.certifications as string); } catch { return []; } })()
      : [];
    certs.forEach((c: any) => {
      this.certificationsArray.push(this.fb.group({
        name: [c.name, Validators.required],
        issuer: [c.issuer, Validators.required],
        issueDate: [c.issueDate, Validators.required],
        expiryDate: [c.expiryDate ?? ''],
        url: [c.url ?? ''],
      }));
    });
  }
}
