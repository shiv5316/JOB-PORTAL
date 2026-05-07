import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-file-uploader',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors"
         [class.border-accent]="isDragging()"
         [class.border-gray-300]="!isDragging()"
         (click)="fileInput.click()"
         (dragover)="onDragOver($event)"
         (dragleave)="isDragging.set(false)"
         (drop)="onDrop($event)">
      <mat-icon class="text-gray-400">cloud_upload</mat-icon>
      <p class="text-sm text-gray-500 mt-2">
        {{ selectedFile() ? selectedFile()!.name : 'Drag & drop or click to browse' }}
      </p>
      @if (error()) {
        <p class="text-xs text-red-500 mt-1">{{ error() }}</p>
      }
      <input #fileInput type="file" class="hidden" [accept]="accept" (change)="onFileChange($event)" />
    </div>
  `,
})
export class FileUploaderComponent {
  @Input() accept: string = 'image/*,application/pdf';
  @Input() maxSizeMb: number = 5;
  @Output() fileSelected = new EventEmitter<File>();

  isDragging = signal(false);
  selectedFile = signal<File | null>(null);
  error = signal<string | null>(null);

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.processFile(file);
    }
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.processFile(file);
    }
  }

  private processFile(file: File): void {
    const maxBytes = this.maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      this.error.set(`File exceeds maximum size of ${this.maxSizeMb} MB`);
      this.selectedFile.set(null);
      return;
    }
    this.error.set(null);
    this.selectedFile.set(file);
    this.fileSelected.emit(file);
  }
}
