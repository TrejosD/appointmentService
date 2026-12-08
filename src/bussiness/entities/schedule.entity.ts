import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { LunchEntity } from './lunch_entity';

export type ScheduleDocument = HydratedDocument<Schedule,{
  lunch: Types.DocumentArray<LunchEntity>
}>;

@Schema({ _id: false })
export class Schedule {
  @Prop({
    index: true,
  })
  days: number[];
  @Prop({
    index: true,
  })
  startYourney: string;
  @Prop({
    index: true,
  })
  endYourney: string;
  @Prop({
    index: true,
  })
  lunch: LunchEntity
}

export const ScheduleSchema = SchemaFactory.createForClass(Schedule);
