import { IsNumber } from 'class-validator';

export class CreateAppointmentDto {
    @IsNumber()
    slotId: number;
}
