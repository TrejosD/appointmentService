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
  
  @Cron('0 6 * * *')
  async createNewAgendas() {
    try{
      const bussinesses = await this.bussinessService.findAll();
      this.logger.log(`Encontrados ${bussinesses.length} BUSINESS`);
      if (bussinesses == null) {
        this.logger.log('Bussiness No encontrados');
      }
      bussinesses.every((buss) =>
        this.availabilityService.populateEmptyAgendas(buss.id),
      );
    }catch(e){
      this.logger.log('Error creando nuevas Availabilities para negocios', e);
    }
  }

  @Cron('0 4 * * *')
  async deleteInActiveAvailabilitiesAndAppointments(){
    try{
      const appResult = await this.appointmentService.deleteInActiveAppointments();
      if(appResult.deleted > 0){
        this.logger.log(`Se eliminaron ${appResult.deleted} citas inActive`);
      }
      const avaResult = await this.availabilityService.deleteInActiveAvailabilities();
      if(avaResult.deleted > 0){
        this.logger.log(`Se eliminaton ${avaResult.deleted} availabilities inActive`);
      }
    }catch(e){
      this.logger.log('Error eliminando citas y avas', e);
    }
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
