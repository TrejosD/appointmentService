import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AppointmentService } from 'src/appointment/appointment.service';
import { AvailabilityService } from 'src/availability/availability.service';
import { BussinessService } from 'src/bussiness/bussiness.service';

@Injectable()
export class TasksService {
  constructor(
    private readonly bussinessService: BussinessService,
    private readonly availabilityService: AvailabilityService,
    private readonly appointmentService: AppointmentService
  ) {}
  // el logger nativo de NEST rastrear la ejecucion.
  private readonly logger = new Logger(TasksService.name);
  findAll() {
    return `This action returns all tasks`;
  }
  
  @Cron('0 2 * * *')
  async createNewAgendas() {
    const bussinesses = await this.bussinessService.findAll();
    if (bussinesses == null) {
      this.logger.log('Bussiness No encontrados');
    }
    bussinesses.every((buss) =>
      this.availabilityService.populateEmptyAgendas(buss.id),
    );
  }

  @Cron('0 4 * * *')
  async deleteInActiveAvailabilitiesAndAppointments(){
    await this.appointmentService.deleteInActiveAppointments();
    await this.availabilityService.deleteInActiveAvailabilities();
  }

  @Cron('*/15 * * * *')
  async inActiveEndedAppointments(){
    try {
      const result = await this.appointmentService.inActiveEndedAppointments();
      if(result.modifiedCount > 0){
        this.logger.log(`Se actualizaron ${result.modifiedCount} citas a inActive`)
      }
    } catch (error) {
      this.logger.log('Error al actualizar citas vencidas', error);
    }
  }

  @Cron('0 */12 * * *')
  async inActiveEndedAvailabilities(){
    try {
      const result = await this.availabilityService.inActiveEndedAvailabilities();
      if(result.modifiedCount > 0){
        this.logger.log(`Se actualizaron ${result.modifiedCount} availabilities a inActive`)
      }
    } catch (error) {
      this.logger.log('Error al actualizar citas vencidas', error);
    }
  }

}
