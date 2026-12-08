import { IsArray, IsString } from "class-validator";
import { LunchDto } from "./create-lunch.dto";

export class ScheduleDto{
    @IsArray()
    days: number[];
    @IsString()
    startYourney: string;
    @IsString()
    endYourney: string;
    @ValidateNested()
      @Type(()=>LunchDto)
      lunch: LunchDto;

}