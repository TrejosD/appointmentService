import { IsString } from "class-validator";

export class LunchDto{
    @IsString()
    breakLabel: string;
    @IsString()
    startBreak: Date;
    @IsString()
    endBreak: Date;
    
}