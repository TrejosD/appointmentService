import { IsArray, IsString } from "class-validator";

export class LunchDto{
    @IsArray()
    breakLabel: string;
    @IsString()
    startBreak: string;
    @IsString()
    endBreak: string;
    
}