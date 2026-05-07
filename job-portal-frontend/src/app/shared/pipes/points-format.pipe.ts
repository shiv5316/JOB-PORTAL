import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'pointsFormat', standalone: true })
export class PointsFormatPipe implements PipeTransform {
  transform(value: number): string {
    return `${value.toLocaleString()} pts`;
  }
}
