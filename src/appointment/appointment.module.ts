import { forwardRef, Module } from '@nestjs/common';
import { AppointmentService } from './appointment.service';
import { AppointmentController } from './appointment.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { Appointment, AppointmentSchema } from './entities/appointment.entity';
import { AvailabilityModule } from 'src/availability/availability.module';
import { AuthModule } from 'src/auth/auth.module';
import { BussinessModule } from 'src/bussiness/bussiness.module';
import { NotificationsModule } from 'src/notifications/notifications.module';


@Module({
  controllers: [AppointmentController],
  providers: [AppointmentService],
  imports: [
    forwardRef(() => AvailabilityModule),
    MongooseModule.forFeature([
      { name: Appointment.name, schema: AppointmentSchema },
    ]),
    forwardRef(() =>  BussinessModule),
    AuthModule, NotificationsModule
  ],
  exports: [AppointmentService],
})
export class AppointmentModule {}
