import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { initializeApp, getApps, App, cert } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { UserDevice, UserDeviceDocument } from './entities/user-device.entity';
import {
  Appointment,
  AppointmentDocument,
} from 'src/appointment/entities/appointment.entity';
import { User, UserDocument } from 'src/auth/entities/user.entity';
import {
  Bussiness,
  BussinessDocument,
} from 'src/bussiness/entities/bussiness.entity';
import {
  Follower,
  FollowerDocument,
} from 'src/bussiness/entities/follower.entity';
import { Product } from 'src/bussiness/entities/product.entity';
import { CreateUserDeviceDto } from './dtos/createUserDeviceDto';
import { Platforms } from './interfaces/platforms.interface';

@Injectable()
export class NotificationsService implements OnModuleInit {
  private firebaseApp!: App;
  constructor(
    @InjectModel(UserDevice.name)
    private readonly userDeviceModel: Model<UserDeviceDocument>,
    @InjectModel(Appointment.name)
    private readonly appointmentModel: Model<AppointmentDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Bussiness.name)
    private readonly bussinessModel: Model<BussinessDocument>,
    @InjectModel(Follower.name)
    private readonly followerModel: Model<FollowerDocument>,
  ) {}
  // metodo inicia el FCM app, con sus credenciales
  onModuleInit() {
    if (getApps.length === 0) {
      const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(
        /\\n/g,
        '\n',
      );
      this.firebaseApp = initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: privateKey,
        }),
      });
    } else {
      this.firebaseApp = getApps()[0];
    }
  }

  //   metodo para enviar una notificacion a un unico dispositivo (Token)
  // todo este metodo no sera necesario nunca. Ya que el objeto pushToken en DB es un array de tokens no uno solo
  async sendPushNotificationToSingleDevice(
    token: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ) {
    const message = {
      token,
      notification: {
        title,
        body,
      },
      data: data || {},
    };
    try {
      const response = await getMessaging(this.firebaseApp).send(message);
      return { success: true, messageId: response };
    } catch (error) {
      if (error instanceof Error)
        return { success: false, error: error.message };
    }
  }
  //* este metodo se utiliza para notificar al usuario, cuando un negocio le cancelo la cita.
  async sendPushCancelationMessage(
    userId: string, body: string, title: string, time: string, service: string, busName: string, info: string
  ){
    const userDevice = await this.userDeviceModel.findOne({userId});
    if(!userDevice || !userDevice.pushToken.length) return;
    const tokens = userDevice.pushToken;
    //creamos el mensaje para FCM
    const message = {
      notification: { title, body },
      data:{
        type:'cancelation',
          time: time,
          busName: busName,
          info:info,
          service: service
      },
      tokens: tokens,
    };
    try {
      //se envia la notificacion a todos los dispositivos
      const response = await getMessaging(
        this.firebaseApp,
      ).sendEachForMulticast(message);
      if (response.failureCount > 0) {
        const failedTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success) {
            const error = resp.error;
            if(
              error?.code === 'messaging/invalid-registration-token' ||
              error?.code === 'messaging/registration-token-not-registered'
            ){
              failedTokens.push(tokens[idx]);
            }
          }
        });
        // todo esto deberia eliminar los token invalidos
        if (failedTokens.length > 0) {
          await this.userDeviceModel.updateOne(
            {userId},
            {$pull:{pushToken: {in: failedTokens}}}
          );
        }
      }
      return { success: true, response };
    } catch (error) {
      if (error instanceof Error) return { success: false, error };
    }
  }

  async sendRateServiceNotification(
    userId: string, body: string, title: string, serviceName: string, busName: string, busId: string, appointmentId: string
  ){
    const userDevice = await this.userDeviceModel.findOne({userId});
    if(!userDevice || !userDevice.pushToken.length) return;
    const tokens = userDevice.pushToken;
    //creamos el mensaje para FCM
    const message = {
      notification: { title, body },
      data:{
        type:'rate_service',
          appointmentId: appointmentId,
          busName: busName,
          busId:busId,
          serviceName: serviceName
      },
      tokens: tokens,
    };
    try {
      //se envia la notificacion a todos los dispositivos
      const response = await getMessaging(
        this.firebaseApp,
      ).sendEachForMulticast(message);
      if (response.failureCount > 0) {
        const failedTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success) {
            const error = resp.error;
            if(
              error?.code === 'messaging/invalid-registration-token' ||
              error?.code === 'messaging/registration-token-not-registered'
            ){
              failedTokens.push(tokens[idx]);
            }
          }
        });
        // todo esto deberia eliminar los token invalidos
        if (failedTokens.length > 0) {
          await this.userDeviceModel.updateOne(
            {userId},
            {$pull:{pushToken: {in: failedTokens}}}
          );
        }
      }
      return { success: true, response };
    } catch (error) {
      if (error instanceof Error) return { success: false, error };
    }
  }

  // metodo envia una mensajes a una coleccion de tokens
  async sendPushNotificationToColecction(
    userId: string,
    title: string,
    body: string,
  ) {
    //*nuevo servicio
    //buscamos los dispositivos del user
    const userDevice = await this.userDeviceModel.findOne({userId});
    if(!userDevice || !userDevice.pushToken.length) return;
    const tokens = userDevice.pushToken;
    //creamos el mensaje para FCM
    const message = {
      notification: { title, body },
      data:{
        type:'new_service'
      },
      tokens: tokens,
    };
    try {
      //se envia la notificacion a todos los dispositivos
      const response = await getMessaging(
        this.firebaseApp,
      ).sendEachForMulticast(message);
      if (response.failureCount > 0) {
        const failedTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success) {
            const error = resp.error;
            if(
              error?.code === 'messaging/invalid-registration-token' ||
              error?.code === 'messaging/registration-token-not-registered'
            ){
              failedTokens.push(tokens[idx]);
            }
          }
        });
        // todo esto deberia eliminar los token invalidos
        if (failedTokens.length > 0) {
          await this.userDeviceModel.updateOne(
            {userId},
            {$pull:{pushToken: {in: failedTokens}}}
          );
        }
      }
      return { success: true, response };
    } catch (error) {
      if (error instanceof Error) return { success: false, error };
    }
  }

  async savePushToken(
    id: string, token: string
  ): Promise<{ success: boolean }> {
    await this.userDeviceModel.findByIdAndUpdate(id, {
      pushToken: token,
    });
    return { success: true };
  }

  async createNewEntry(createUserDeviceDto: CreateUserDeviceDto){
    const {userId, pushToken, deviceId, platform} = createUserDeviceDto;
    //* si el token pertenecia a otro usuario lo eliminamos.
    await this.userDeviceModel.updateMany({
      userId: { $ne: userId}, pushToken:pushToken},{$pull: {pushToken:pushToken}
    });
    //registramos el dispositivo del usuario actual 
    const updateDevice = await this.userDeviceModel.findOneAndUpdate({userId},
      {
      $setOnInsert:{
        platform: platform,
      },
      $addToSet:{pushToken: pushToken, deviceId: deviceId}
    },
    {new: true, upsert: true});
    return updateDevice;
  }

  async newAppointmentNotification(appointmentId: string) {
    const appointmentInfo = await this.appointmentModel.findById(appointmentId);
    if (!appointmentInfo)
      throw new NotFoundException('Appointment informacion not found');
    const userDevice = await this.userDeviceModel.findById(
      appointmentInfo?.customerID,
    );
    const customer = await this.userModel.findById(appointmentInfo?.customerID);
    // este metodo va a llamar al metodo
    // metodo necesita token, titulo, body, record? string,string
    const response = await this.sendPushNotificationToColecction(
      appointmentInfo.customerID,
      'Nueva cita',
      `${customer?.fullName}: agendó una cita ${appointmentInfo.startTime.toISOString()}`,
    );
    return response;
  }

  async newFollowerNotification(userId: string, bussId: string) {
    // todo necesito una correlacion entre el bussiness y el user, dueño de ese bussiness.
    const userInfo = await this.userModel.findById(userId);
    if (!userInfo) throw new NotFoundException('User informacion not found');
    const buss = await this.bussinessModel.findById(bussId);
    if (!buss) throw new NotFoundException('Bussiness information not found');
    // todo el user device, lo debo buscar con el userID, guardado en el modelo del bussiness
    const userDevice = await this.userDeviceModel.findById(buss.userId);
    // este metodo va a llamar al metodo
    // metodo necesita token, titulo, body, record? string,string
    const response = await this.sendPushNotificationToColecction(
      userId,
      'Nuevo Seguidor',
      `${userInfo?.fullName} es ahora un nuevo seguidor`,
    );
    return response;
  }
  async sentAddNotification(bussId: string, product: Product) {
    // todo aca voy a necesitar tambien un producto
    const followers = await this.followerModel.findById({
      bussinessId: bussId,
    });
    if (!followers)
      throw new NotFoundException('Follower informacion not found');
    const buss = await this.bussinessModel.findById(bussId);
    if (!buss) throw new NotFoundException('Bussiness information not found');
    const followersIds = followers.userFollower;
    // aca tengo una lista de UserIds. Con cada uno de estos ids, debo, buscar el user, y de ahi si, obtengo los pushToken y toda la info
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    followersIds.map(async (follower) => {
      const user = await this.userModel.findById(follower);
      if (!user) throw new NotFoundException('User not found');
      const userDevice = await this.userDeviceModel.findById(user.id);
      const response = await this.sendPushNotificationToColecction(
        user.id,
        'Producto en Promoción',
        `${product.name} se encuentra en promoción ahora}`,
      );
      return response;
    });
    // todo necesito para aca userID, buscar el pushToken. Puede que nesite crear algun otro metodo adicional
    // metodo necesita token, titulo, body, record? string,string
  }
}
