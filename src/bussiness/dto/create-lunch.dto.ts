import { IsString } from "class-validator";

export class LunchDto{
    @IsString()
    breakLabel: string;
    @IsString()
    startBreak: string;
    @IsString()
    endBreak: string;
    
}