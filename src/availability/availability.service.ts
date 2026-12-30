/* eslint-disable @typescript-eslint/no-unsafe-argument */
import {
  BadRequestException,
  ConflictException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateAvailabilityDto } from './dto/create-availability.dto';
import {
  Availability,
  AvailabilityDocument,
} from './entities/availability.entity';
import { Model, Connection, isValidObjectId } from 'mongoose';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { BussinessService } from 'src/bussiness/bussiness.service';
import { Appointment } from 'src/appointment/entities/appointment.entity';
import {
  SpaceTime,
  SpaceTimeDocument,
} from 'src/bussiness/entities/space_time.entity';
import { AppointmentService } from 'src/appointment/appointment.service';
import {
  Bussiness,
  BussinessDocument,
} from 'src/bussiness/entities/bussiness.entity';
import { AppointmentInfo } from './entities/appointment_info.entity';

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectModel(SpaceTime.name)
    private readonly spaceTimeModel: Model<SpaceTimeDocument>,
    @InjectModel(Availability.name)
    private readonly availabilityModel: Model<AvailabilityDocument>,
    @InjectModel(Bussiness.name)
    private readonly bussinessModel: Model<BussinessDocument>,
    @Inject(forwardRef(() => BussinessService))
    private readonly bussinessService: BussinessService,
    @Inject(forwardRef(() => AppointmentService))
    private readonly appointmentService: AppointmentService,
    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  // este metodo deberia crear un dia de espacios disponibles para citas
  async create(createAvailabilityDto: CreateAvailabilityDto) {
    const newAva = await this.createInfoToAvailabilityModel(
      createAvailabilityDto.bussinessID,
      new Date(),
    );
    return newAva;
  }
  // este metodo crea los dias necesarios de agenda, desde hoy a 14 dias
  async populateEmptyAgendas(id: string) {
    //* este id es un bussId.
    const buss = await this.bussinessService.findOneById(id);
    const dates = this.createDayList(new Date(), buss!.schedule.days);
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    dates.every(async (dayDate) => {
      // revisamos si la fecha "dayDate" actual existe
      const existDate = await this.findDatesAlreadyCreated(id, dayDate);
      // si la fecha actual no existe, la creamos
      if (!existDate) {
        await this.createInfoToAvailabilityModel(id, dayDate);
      }
    });
  }
  // metodo revisa los espacios de agenda creados actualmente
  async findDatesAlreadyCreated(id: string, dayDate: Date): Promise<boolean> {
    const avas = await this.availabilityModel
      .find({ bussinessID: id })
      .select('dayDate')
      .lean()
      .exec();
    return avas.some((ava) => {
      const avaDate = this.cleanDate(ava.dayDate);
      const dateToCompare = this.cleanDate(dayDate);
      return new Date(avaDate).getTime() === new Date(dateToCompare).getTime();
    });
  }
  // este metodo crea un dia de availability sloths vacios, para un bussines, en la fecha indicada.
  async createInfoToAvailabilityModel(id: string, dayDate: Date) {
    const buss = await this.bussinessService.findOneById(id);
    if (buss != null) {
      const schedule = buss?.schedule;
      const slots = this.createEmptyAgenda(
        dayDate,
        schedule.startYourney,
        schedule.endYourney,
        buss.defaultAppointmentTime,
        // schedule.lunch.breakLabel,
        schedule.lunch.startBreak,
        schedule.lunch.endBreak,
      );
      const infoNeeded = {
        bussinessID: id,
        dayDate: dayDate,
        slots: slots,
      };
      const newAva = await this.availabilityModel.create({ ...infoNeeded });
      return newAva;
    }
  }
  // metodo limpia el formato de fecha
  cleanDate(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
  }
  // metodo crea una lista de fechas basado en hoy, los dias que le indiquemos adelante.
  //*aca vamos a crear solo los dias, de acuerdo a el horario seleccionado
  createDayList(
    today: Date,
    allowedDays: number[],
    daysToGenerate: number = 10,
  ): Date[] {
    if (!allowedDays || allowedDays.length == 0) return [];
    const dateList: Date[] = [];
    const currentDate = new Date(today);
    //*se comento, ya que creo no es necesario al mover el aumento de currentDate al final
    // currentDate.setDate(currentDate.getDate() -1);
    while (dateList.length < daysToGenerate) {
      const jsDay = currentDate.getDay();
      const mappedDay = jsDay === 0 ? 7 : jsDay;
      if (allowedDays.includes(mappedDay)) {
        dateList.push(new Date(currentDate));
      }
      currentDate.setDate(currentDate.getDate() + 1);
    }
    return dateList;
  }
  // metodo escuentra todos los espacios availability para un bussiness
  async findAvaByBussID(id: string, fromDate?: string) {
    const startOfDay = fromDate
      ? new Date(`${fromDate}T00:00:00.000Z`)
      : new Date(new Date().setUTCHours(0, 0, 0, 0));

    try {
      const allAvas = await this.availabilityModel
        .find({
          bussinessID: id,
          status: 'active',
          dayDate: { $gte: startOfDay },
        })
        .sort({ dayDate: 1 })
        .exec();
      return allAvas;
    } catch (e) {
      if (e instanceof Error) {
        throw new NotFoundException(`Availability error`, e);
      }
    }
  }

  getDayMonth = (date: Date): string => {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}-${month}`;
  };

  //metodo busca el availability de un buss para un unico dia.
  async findAvaByBussNDate(id: string, date: string) {
    const avaList = await this.availabilityModel.find({ bussinessID: id });
    const ava = avaList.find(
      (ava) =>
        this.getDayMonth(new Date(ava.dayDate)) ===
        this.getDayMonth(new Date(date)),
    );
    return ava;
  }

  // metodo retorna todos los espacios availability
  async findAll() {
    const ava = await this.availabilityModel.find({});
    return ava;
  }
  // metodo busca un availability con el ID, bussID y dayDate
  async findOne(term: string) {
    let ava: Availability | null = null;
    try {
      if (isValidObjectId(term)) {
        ava = await this.availabilityModel.findById(term);
      }
      if (!ava) {
        ava = await this.availabilityModel.findOne({ bussinessID: term });
      }
      return ava;
    } catch (error) {
      if (error instanceof Error) {
        throw new NotFoundException(`Availability not found`, error);
      }
    }
  }

  async findAvaBySlothID(id: string) {
    try {
      if (isValidObjectId(id)) {
        const ava = await this.availabilityModel.findOne({
          'slots._id': id,
        } as any);
        return ava;
      }
    } catch (error) {
      if (error instanceof Error) {
        throw new BadRequestException(
          'Find Ava by sloth id. Didnt success',
          error,
        );
      }
    }
  }

  async findSlothByAppointmentId(id: string, slothId: string) {
    const ava = await this.findOne(id);
    const sloths = ava?.slots.filter((item) => item.reservationId === slothId);
    return sloths;
  }

  async freeAvailabilitySpace(
    ava: Availability,
    appointment: Appointment,
    slothId: string,
  ) {
    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      const spacesToFree = ava?.slots.filter(
        (item) => item.reservationId === slothId,
      );
      const buss = await this.bussinessModel.findById(appointment.bussinessID);
      if (!buss) throw new NotFoundException('Bussiness information not found');
      spacesToFree?.forEach((item) => {
        const startTime = item.startTime;
        const bussTime = buss.defaultAppointmentTime;
        const slothTime = new Date(startTime.getTime() + bussTime * 60000);
        item.endTime = slothTime;
        item.isAvailable = true;
        item.reservationId = '';
        item.reservationInfo = new AppointmentInfo();
      });
      ava.markModified('slots');
      await ava?.save({ session });
      await session.commitTransaction();
      return 'Appointment Space Free';
    } catch (error) {
      if (error instanceof Error) {
        if (error.name == 'BadRequestException') {
          throw new BadRequestException(error.message);
        }
        if (error.name == 'NotFoundException') {
          throw new NotFoundException(error.message);
        } else {
          throw new ConflictException(
            'Lo sentimos. El espacio no pudo ser liberado, contact admin',
          );
        }
      }
    } finally {
      await session.endSession();
    }
  }
  //metodo elimina todos los availabilities inactivos
  async deleteInActiveAvailabilities() {
    const result = await this.availabilityModel.deleteMany({
      status: 'inActive',
    });
    return {
      deleted: result.deletedCount,
    };
  }

  /*
  1- reviso si necesito mas de un sloth.
  2- si solo necesito 1 busco el sloth necesario y edito, 
  3- si necesito mas de un sloth, busco el siguiente y debo editar los necesarios.
   */
  // metodo actualiza un espacio de agenda para cita
  async updateAppointment(
    id: string,
    appointment: Appointment,
    fullName: string,
    userId: string,
    productId: string,
    serviceName: string,
  ) {
    //* el AppointmentDto, tiene el slothId.
    //todo, puedo buscar el producto por id, redusco la necesidan de datos, y DB funciona mas rapido
    const product = await this.bussinessService.findProductByID(
      appointment.bussinessID,
      appointment.productID,
    );
    const newApp = await this.updateAgendaSpace(
      appointment,
      product!.time,
      id,
      fullName,
      userId,
      productId,
      serviceName,
    );
    return newApp;
  }
  // metodo elimina un espacio de availability.
  async remove(id: string) {
    const { deletedCount } = await this.availabilityModel.deleteOne({
      _id: id,
    });
    if (deletedCount === 0) {
      throw new NotFoundException(`Agenda space not found - ID: ${id}`);
    }
    return `Removed - true`;
  }
  // metodo selecciona el espacios availability y lo convierte en un appointment. Tomando los espacios necesarios de acuerdo al tiempo.
  async updateAgendaSpace(
    appointment: Appointment,
    time: number,
    id: string,
    fullName: string,
    userId: string,
    productId: string,
    serviceName: string,
  ) {
    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      const buss = await this.bussinessService.getAppointmentTimeByBusiness(
        appointment.bussinessID,
      );
      const ava = await this.findOne(id);
      if (ava == null || buss == null) {
        throw new NotFoundException(
          `Espacio no encontrado, Incorrect Bussiness ID`,
        );
      }
      const slots = ava?.slots;
      const startTime = appointment.startTime;
      const neededTime = time;
      const timeForDate = buss.defaultAppointmentTime;
      let blocksNeeded = neededTime / timeForDate;
      if (blocksNeeded <= 1) {
        blocksNeeded = 1;
      }
      //todo este metodo puede mejorar mas, sin buscar por toda la agenda, podria buscar solamente el sloth por el startTIme && update spacio.
      const spaceTime = this.getConsecutiveSlots(
        slots,
        startTime,
        blocksNeeded,
      );
      spaceTime?.every((item) => {
        const startTime = new Date(appointment.startTime).getTime();
        item.isAvailable = false;
        item.endTime = new Date(startTime + neededTime * 60000);
        item.reservationId = appointment._id.toString();
        item.reservationInfo = { fullName, userId, productId, serviceName };
      });
      ava.markModified('slots');
      await ava?.save({ session });
      await session.commitTransaction();
      const appEndTime = new Date(startTime.getTime() + neededTime * 60000);
      await this.appointmentService.updateEndTime(
        appointment._id.toString(),
        appEndTime,
      );
      return spaceTime;
    } catch (error) {
      if (error instanceof Error) {
        if (error.name == 'BadRequestException') {
          throw new BadRequestException(error.message);
        }
        if (error.name == 'NotFoundException') {
          throw new NotFoundException(error.message);
        } else {
          throw new ConflictException(
            'Lo sentimos. El espacio seleccionado ya fue ocupado',
          );
        }
      }
    } finally {
      await session.endSession();
    }
  }
  //*con este metodo, obtengo el espacio de cita que se va a agendar.
  async getSlothById(slothId: string) {
    try {
      return this.spaceTimeModel.findOne({ 'slots._id': slothId });
    } catch (error) {
      if (error instanceof Error) {
        throw new NotFoundException('Space Time not found', error);
      }
    }
  }
  // este metodo, retorna una lista con los espacios para cita, de acuerdo al tiempo del producto
  getConsecutiveSlots(
    agenda: SpaceTime[],
    startTime: Date,
    blocksNeeded: number,
  ): SpaceTime[] | null {
    // encuentra el bloque inicial de acuerda a la hora de cita
    const startIndex = agenda.findIndex(
      (item) =>
        new Date(item.startTime).getTime() === new Date(startTime).getTime(),
    );
    // si el index es -1, no existe. null
    if (startIndex === -1) return null;
    // creo una lista nueva con los espacios necesarios para la cita
    const slots = agenda.slice(
      startIndex,
      startIndex + Math.ceil(blocksNeeded),
    );
    // si no tenemos los espacios necesarios. null
    if (slots.length < blocksNeeded) {
      throw new ConflictException('Not enought space for service');
    }
    const consecutive = slots.every((slot, index) => {
      // esto debe darnos BadRequest, cuando apartir de segun espacio No esta disponible.
      if (!slot.isAvailable && index !== 0) {
        throw new BadRequestException(
          `Ventana de tiempo insuficente para el servicio seleccionado`,
        );
      }
      // esto nos debe dar NotFound, cuando el primer espacio no esta disponible
      if (!slot.isAvailable) {
        throw new NotFoundException(`Espacio para cita no disponible`);
      }
      // si todo sale bien retornamos el espacio
      if (index === 0) {
        return true;
      }
      return slot.startTime.getTime() === slots[index - 1].endTime.getTime();
    });
    // este ternario, si consecutive is true, retorno los slots sino null.
    return consecutive ? slots : null;
  }

  getMinutesSustractionByDates(start: Date, end: Date) {
    const numberStart = start.getTime();
    const numberEnd = end.getTime();
    const diff = Math.abs(numberEnd - numberStart);
    const minutes = diff / (1000 * 60);
    return minutes;
  }

  //se inActiva cada Availability, pasadas 24hrs de su dia.
  async inActiveEndedAvailabilities() {
    const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const avas = await this.availabilityModel.updateMany(
      {
        status: 'active',
        dayDate: { $lte: cutoffTime },
      },
      {
        $set: { status: 'inActive' },
      },
    );
    return avas;
  }

  updateDayDate(time: Date, today: Date) {
    return new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate(),
        time.getUTCHours(),
        time.getUTCMinutes(),
      ),
    );
  }

  updateYourneyRange(
    startTemplate: Date,
    endTemplate: Date,
    startLunch: Date,
    endLunch: Date,
    dayBase: Date,
  ): {
    startYourneyTime: Date;
    endYourneyTime: Date;
    breakStartTime: Date;
    breakEndTime: Date;
  } {
    // 1. Asignamos el día base a ambas horas (usando tu método corregido)
    const startYourneyTime = this.updateDayDate(startTemplate, dayBase);
    const endYourneyTime = this.updateDayDate(endTemplate, dayBase);
    const breakStartTime = this.updateDayDate(startLunch, dayBase);
    const breakEndTime = this.updateDayDate(endLunch, dayBase);
    // 2. Si la hora de fin es menor o igual a la de inicio, significa que cruza medianoche
    if (endYourneyTime <= startYourneyTime) {
      endYourneyTime.setUTCDate(endYourneyTime.getUTCDate() + 1);
    }
    if (breakStartTime <= startYourneyTime) {
      breakStartTime.setUTCDate(breakStartTime.getUTCDate() + 1);
    }
    if (breakEndTime <= startYourneyTime) {
      breakEndTime.setUTCDate(breakEndTime.getUTCDate() + 1);
    }
    return { startYourneyTime, endYourneyTime, breakStartTime, breakEndTime };
  }

  // con este metodo creo los sloths vacios basado en el horario del bussiness
  //*la fecha del dia es necesaria para tambien buscar los sloths por su fecha del dia.
  createEmptyAgenda(
    today: Date, //fecha del dia
    startYourney: Date, //dato Date
    endYourney: Date, //dato Date no necesita parsear
    timeSpace: number = 30,
    // breakLabel: string = 'lunch',
    breakTime: Date,
    breakEnd: Date,
  ): {
    startTime: Date;
    endTime: Date;
    isAvailable: boolean;
    reservationID?: string;
  }[] {
    // configurar el inicio y fin laboral
    const dayAgenda: {
      startTime: Date;
      endTime: Date;
      isAvailable: boolean;
      reservationID?: string;
      breakLabel?: string;
    }[] = [];
    //*aca tomamos los tiempos de schedule y les cambiamos la fecha
    const { startYourneyTime, endYourneyTime, breakStartTime, breakEndTime } =
      this.updateYourneyRange(
        startYourney,
        endYourney,
        breakTime,
        breakEnd,
        today,
      );
    const deadTime = this.getMinutesSustractionByDates(
      breakStartTime,
      breakEndTime,
    );
    // interar en bloques de tiempo segun timeSpace minutos
    while (startYourneyTime < endYourneyTime) {
      const blockStart = new Date(startYourneyTime);
      const blockEnds = new Date(startYourneyTime);
      //* ese metodo crea los sloths necesarios para lunch
      if (blockStart.getTime() === breakStartTime.getTime()) {
        const slothNeeded = deadTime / timeSpace;
        const lunchSloths = this.createLunchTimeSpace(
          blockStart,
          deadTime,
          blockEnds,
          slothNeeded,
        );
        startYourneyTime.setMinutes(startYourneyTime.getMinutes() + deadTime);
        dayAgenda.push(...lunchSloths);
        //*esta resta se hace, xq se esta quebrando el ciclo de creacion de espacios. Y pasar al siguiente bloque, generaba un salto mas de timepo indebido
        startYourneyTime.setMinutes(startYourneyTime.getMinutes() - timeSpace);
        //*este metodo me genero que los sloths para el lunch no se crearan. del todo. Lo que de momento funciona genial. Espacio vacio para lunch
      } else {
        blockEnds.setMinutes(blockEnds.getMinutes() + timeSpace);
        dayAgenda.push({
          startTime: blockStart,
          endTime: blockEnds,
          isAvailable: true,
          reservationID: undefined,
        });
      }
      // pasar al siguiente bloque
      startYourneyTime.setMinutes(startYourneyTime.getMinutes() + timeSpace);
    }
    return dayAgenda;
  }

  createLunchTimeSpace(
    startTime: Date,
    deadTime: number,
    blockEnds: Date,
    slothsNeeded: number,
  ) {
    let space: number = 1;
    const dayAgenda: {
      startTime: Date;
      endTime: Date;
      isAvailable: boolean;
      reservationID?: string;
      breakLabel?: string;
    }[] = [];
    while (space >= slothsNeeded) {
      dayAgenda.push({
        startTime: startTime,
        endTime: blockEnds,
        isAvailable: false,
        reservationID: undefined,
        breakLabel: 'lunch',
      });
      startTime.setMinutes(startTime.getMinutes() + deadTime);
      space++;
    }
    return dayAgenda;
  }
}
