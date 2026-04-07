import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'category'
})
export class CategoryPipe implements PipeTransform {
    transform(category: number): string {
        const statusMap: { [key: number]: string } = {
            1: 'Bar',
            2: 'Discoteca',
            3: 'Licorera/Botillería',
            4: 'Discobar',
            5: 'Gastrobar'
        };
        return statusMap[category] || 'Sin categoría';
    }
}