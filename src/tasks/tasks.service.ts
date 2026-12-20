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
    bussinesses.forEach((buss) =>
      this.availabilityService.populateEmptyAgendas(buss.id),
    );
  }

  @Cron('0 4 * * *')
  async deleteInActiveAppoinments(){
    this.appointmentService.deleteInActiveAppointments();
  }

  @Cron('0 5 * * *')
  async deleteinActiveAvailabilities(){
    this.availabilityService.deleteInActiveAvailabilities();
  }

}
