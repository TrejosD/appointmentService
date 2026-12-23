import { forwardRef, Module } from '@nestjs/common';
import { AvailabilityService } from './availability.service';
import { AvailabilityController } from './availability.controller';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Availability,
  AvailabilitySchema,
} from './entities/availability.entity';
import { BussinessModule } from 'src/bussiness/bussiness.module';
import { AppointmentModule } from 'src/appointment/appointment.module';
import {
  Bussiness,
  BussinessSchema,
} from 'src/bussiness/entities/bussiness.entity';
import { SpaceTime } from 'src/bussiness/entities';
import { SpaceTimeSchema } from 'src/bussiness/entities/space_time.entity';

@Module({
  controllers: [AvailabilityController],
  providers: [AvailabilityService],
  imports: [
    forwardRef(()=> BussinessModule),
    forwardRef(() => AppointmentModule),
    MongooseModule.forFeature([
      { name: Availability.name, schema: AvailabilitySchema },
      { name: Bussiness.name, schema: BussinessSchema },
      { name: SpaceTime.name, schema: SpaceTimeSchema },
    ]),
  ],
  exports: [AvailabilityService],
})
export class AvailabilityModule {}
