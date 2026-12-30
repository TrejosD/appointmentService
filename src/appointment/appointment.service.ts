import {
  BadRequestException,
  ConflictException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { InjectModel } from '@nestjs/mongoose';
import {
  Appointment,
  AppointmentDocument,
} from './entities/appointment.entity';
import { Model, isValidObjectId } from 'mongoose';
import { AvailabilityService } from 'src/availability/availability.service';
import { CreateAppByBussDto } from './dto/create_by_buss-appointment.dto';
import { AuthService } from 'src/auth/auth.service';
import { BussinessService } from 'src/bussiness/bussiness.service';
import { User } from 'src/auth/entities/user.entity';
import { NotificationsService } from 'src/notifications/notifications.service';
import { DeleteAppointmentDto } from './dto/delete_appointment.dto';

@Injectable()
export class AppointmentService {
  constructor(
    @InjectModel(Appointment.name)
    private readonly appointmentModel: Model<AppointmentDocument>,
    @Inject(forwardRef(() => AvailabilityService))
    private readonly availabilityService: AvailabilityService,
    private readonly authService: AuthService,
    @Inject(forwardRef(() => BussinessService))
    private readonly bussService: BussinessService,
    private readonly notificationService: NotificationsService,
  ) {}
  // metodo agenda una cita, en el espacio ID seleccionado "AvailabilitySpace". **Si el producto, necesita un tiempo mayor a un solo sloth de tiempo, agenda el siguiente espacio automaticamente si esta disponible, sino, error.
  async create(id: string, createAppointmentDto: CreateAppointmentDto) {
    //primero se crea la cita
    const newApp = await this.appointmentModel.create(createAppointmentDto);
    const user = await this.authService.getUserById(
      createAppointmentDto.customerID,
    );
    const bussUserId = await this.bussService.findUserIdByBuss(
      createAppointmentDto.bussinessID,
    );
    if (bussUserId == null) {
      throw new NotFoundException(
        'UserId not found for business',
        createAppointmentDto.bussinessID,
      );
    }
    const serviceName = await this.bussService.findProductByID(
      createAppointmentDto.bussinessID,
      createAppointmentDto.productID,
    );
    if (serviceName == null) {
      console.log('Product not Found');
    }
    try {
      //2 se edita el espacio de Availability
      const spaceUpdated = await this.availabilityService.updateAppointment(
        id,
        newApp,
        user!.fullName,
        createAppointmentDto.customerID,
        createAppointmentDto.productID,
        serviceName!.name,
        // createAppointmentDto.slothID,
      );
      //3 si todo sale bien, se envia la notificacion.
      await this.notificationService.sendPushNotificationToColecction(
        bussUserId.userId.toString(),
        'Nuevo Servicio',
        `Cita nueva para: ${serviceName!.name}`,
      );
      return spaceUpdated;
    } catch (error) {
      //*de tener error se elimina la cita.
      await this.remove(newApp._id.toString());
      if (error instanceof Error) {
        if (error.name == 'BadRequestException') {
          throw new BadRequestException(error.message);
        }
        if (error.name == 'NotFoundException') {
          throw new NotFoundException(error.message);
        }
        if (error.name == 'ConflictException') {
          throw new ConflictException(error.message);
        }
      }
    }
  }

  getTime = (date: Date): string => {
    return date.toISOString().slice(11, 16);
  };

  formatTime = (time: string): string => {
    const [hours, minutes] = time.split(':');
    return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
  };
  //ese metodo busca crear un appointment desde el bussId
  async createByBuss(bussId: string, createByBuss: CreateAppByBussDto) {
    try {
      const ava = await this.availabilityService.findAvaByBussNDate(
        bussId,
        createByBuss.dayDate,
      );
      if (!ava) {
        throw new NotFoundException('availability no encontrado');
      }
      const slot = ava.slots.find((slot) => {
        return (
          this.getTime(new Date(slot.startTime)) ===
          this.formatTime(createByBuss.startTime)
        );
      });
      if (!slot) {
        throw new NotFoundException('Sloth no encontrado');
      }
      const space = await this.create(ava.id, {
        bussinessID: bussId,
        customerID: createByBuss.customerID,
        // eslint-disable-next-line @typescript-eslint/no-base-to-string
        slothID: slot._id.toString(),
        productID: createByBuss.productID,
        dayDate: ava.dayDate,
        startTime: slot.startTime,
      });
      return space;
    } catch (error) {
      if (error instanceof Error) throw new NotFoundException(error.message);
    }
  }
  // metodo retorna todas las citas. appointment
  async findAll() {
    const allApp = await this.appointmentModel.find({});
    return allApp;
  }

  //si funciona este metodo ya no seria necesario
  async findCustomerInfo(id: string) {
    let user: User | null = null;
    try {
      const app = await this.appointmentModel.findById(id);
      if (app != null) {
        user = await this.authService.getUserById(app.customerID);
      }
      const fullName = user!.fullName;
      const userId = user!._id.toString();
      const productId = app?.productID;
      return { fullName, userId, productId };
    } catch (e) {
      throw new NotFoundException(`User not found: ${e}`);
    }
  }

  // metodo retorna una cita, de acuerdo al ID
  async findOne(term: string) {
    let app: Appointment | null = null;
    try {
      if (isValidObjectId(term)) {
        app = await this.appointmentModel.findById(term);
      }
      if (!app) {
        app = await this.appointmentModel.findOne({ customerID: term });
      }
      if (!app) {
        app = await this.appointmentModel.findOne({ startTime: term });
      }
      return app;
    } catch (error) {
      throw new NotFoundException(
        `Appointment: ${term} not found - Error: ${error}`,
      );
    }
  }
  // este metodo retorna todas las citas ACTIVAS de usuario
  async findOneByUserId(id: string) {
    try {
      const app = await this.appointmentModel
        .find({ customerID: id, status: 'active' })
        .sort({ startTime: 1 })
        .exec();
      return app;
    } catch (error) {
      throw new NotFoundException(
        `Appointment with id: ${id} not found - Error: ${error}`,
      );
    }
  }
  // metodo para editar un espacio de cita
  // todo dar la posibilidad al usuario de editar su cita
  async update(id: string, updateAppointmentDto: UpdateAppointmentDto) {
    const appointmentToUpdate = await this.findOne(id);
    if (appointmentToUpdate == null) {
      throw new NotFoundException('Appointment Spaces not found');
    }
    appointmentToUpdate?.updateOne(updateAppointmentDto);
    return appointmentToUpdate;
  }

  //* este metodo elimina la cita, y libera el espacio, para nuevas citas.
  async remove(id: string) {
    const appointment = await this.appointmentModel.findById(id);
    if (!appointment) throw new NotFoundException('Appointment not found');
    const ava = await this.availabilityService.findAvaBySlothID(
      appointment.slothID,
    );
    if (!ava) throw new NotFoundException('Availability not found');
    await this.availabilityService.freeAvailabilitySpace(ava, appointment, id);
    const { deletedCount } = await this.appointmentModel.deleteOne({ _id: id });
    if (deletedCount === 0) {
      throw new NotFoundException(`Appointment with id: ${id} not found`);
    }
    return 'Appointment Deleted';
  }

  async deleteInActiveAppointments() {
    const result = await this.appointmentModel.deleteMany({
      status: 'inActive',
    });
    return {
      deleted: result.deletedCount,
    };
  }

  async inActiveEndedAppointments() {
    //margen de tiempo 15 minutos despues de la cita.
    const cutoffTime = new Date(Date.now() - 15 * 60 * 1000);
    const appsToInActive = await this.appointmentModel
      .find({
        status: 'active',
        startTime: { $lt: cutoffTime },
      })
      .lean();
    if (appsToInActive.length === 0) return;
    const ids = appsToInActive.map((app) => app._id);
    await this.appointmentModel.updateMany(
      { _id: { $in: ids } },
      { $set: { status: 'inActive' } },
    );
    //todo el slothId, puedo obtener el serviceName
    const results = await Promise.allSettled(
      appsToInActive.map((app) =>
        this.notificationService.sendRateServiceNotification(
          app.customerID,
          'Cual fue tu experiencia de servicio',
          'Gracias por visitarnos',
          'service',
          'negocio',
          app.bussinessID,
          app._id.toString(),
        ),
      ),
    );
    return results;
  }

  //*este metodo usa el dueño de negocio para eliminar una cita
  async deleteByOwner(id: string, deleteAppointmentDto: DeleteAppointmentDto) {
    const appointment = await this.appointmentModel.findById(id);
    if (!appointment) throw new NotFoundException('Appointment not found');
    const ava = await this.availabilityService.findAvaBySlothID(
      appointment.slothID,
    );
    if (!ava) throw new NotFoundException('Availability not found');
    await this.notificationService.sendPushCancelationMessage(
      appointment.customerID,
      'Appointment Canceled by Business',
      'Appoinment Canceled',
      deleteAppointmentDto.time,
      deleteAppointmentDto.service,
      deleteAppointmentDto.busName,
      deleteAppointmentDto.info,
    );
    await this.availabilityService.freeAvailabilitySpace(ava, appointment, id);
    const { deletedCount } = await this.appointmentModel.deleteOne({ _id: id });
    if (deletedCount === 0) {
      throw new NotFoundException(`Appointment with id: ${id} not found`);
    }
    return 'Appointment Deleted';
  }

  async updateEndTime(id: string, time: Date) {
    const app = await this.appointmentModel.updateOne(
      { _id: id },
      { $set: { endTime: time } },
    );
    return app.modifiedCount;
  }
}
