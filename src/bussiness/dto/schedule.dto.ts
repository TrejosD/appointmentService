import { IsArray, IsString, ValidateNested } from "class-validator";
import { LunchDto } from "./create-lunch.dto";
import { Type } from "class-transformer";

export class ScheduleDto{
    @IsArray()
    days: number[];
    @IsString()
    startYourney: Date;
    @IsString()
    endYourney: Date;
    @ValidateNested()
      @Type(()=>LunchDto)
      lunch: LunchDto;

}