import { Pipe, PipeTransform, inject } from '@angular/core';
import { BusinessCategoryService } from '../services/business-category.service';

@Pipe({
    name: 'category',
    pure: false
})
export class CategoryPipe implements PipeTransform {
    private readonly businessCategoryService = inject(BusinessCategoryService);

    transform(category: number | null | undefined): string {
        return this.businessCategoryService.getName(category);
    }
}
