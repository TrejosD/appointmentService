import { IsString } from "class-validator";

export class DeleteAppointmentDto{
@IsString()
busName: string;
@IsString()
info: string;
@IsString()
time: string;
@IsString()
service: string;
}