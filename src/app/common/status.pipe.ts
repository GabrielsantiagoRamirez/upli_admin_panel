import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'status'
})
export class StatusPipe implements PipeTransform {
    transform(statusId: number): string {
        const statusMap: { [key: number]: string } = {
            0: 'Pendiente',
            1: 'Aceptada',
            2: 'Rechazada',
            3: 'Cancelada',
            4: 'Completada'
        };
        return statusMap[statusId] || 'Desconocido';
    }
}