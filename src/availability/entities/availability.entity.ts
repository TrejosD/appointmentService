import { Document, HydratedDocument, Types } from 'mongoose';
import { Prop, SchemaFactory, Schema } from '@nestjs/mongoose';
import {
  SpaceTime,
  SpaceTimeSchema,
} from 'src/bussiness/entities/space_time.entity';

export type AvailabilityDocument = HydratedDocument<
  Availability,
  { slots: Types.DocumentArray<SpaceTime> }
>;

@Schema()
export class Availability extends Document {
  @Prop({
    type: Types.ObjectId, ref: 'Bussiness',
    required: true,
  })
  bussinessID: string;
  @Prop({
    required: true,
  })
  dayDate: Date;
  @Prop({
    type: [SpaceTimeSchema],
    index: true,
  })
  slots: SpaceTime[];
  @Prop({
    default:'active'
  })
  status: string;
}

export const AvailabilitySchema = SchemaFactory.createForClass(Availability);
AvailabilitySchema.index({ bussinessID: 1, dayDate: 1 }), {unique: true};

/*el Json de este objeto se deberia ver asi

{
bussinessId: asdlkjasldjs,
dayDate: 2026/08/21,
slots:[
{_id:adsasdasd,
startTime: 9:00 am,
endTime: 9:30 am,
isAvailable: true,
},
{_id:adsasdasd,
startTime: 9:30 am,
endTime: 10:00 am,
isAvailable: false,
reservationId: asdasd
}]}
 */
