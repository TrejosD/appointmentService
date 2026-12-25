import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Bussiness, BussinessDocument } from './entities/bussiness.entity';
import { Follower, FollowerDocument } from './entities/follower.entity';
import {
  CreateBussinessDto,
  UpdateBussinessDto,
  FindNearBussinessDto,
  ExtraBussinessInfoDto,
} from './dto';
import { AvailabilityService } from 'src/availability/availability.service';
import { Product, ProductDocument } from './entities/product.entity';

@Injectable()
export class BussinessService {
  constructor(
    @InjectModel(Bussiness.name)
    private readonly bussinessModel: Model<BussinessDocument>,
    @InjectModel(Product.name)
    private readonly productModel:Model<ProductDocument>,
    @InjectModel(Follower.name)
    private readonly followerModel: Model<FollowerDocument>,
    @Inject(forwardRef(() => AvailabilityService))
    private readonly availabilityService: AvailabilityService
  ) {}
  // crea un bussiness nuevo
  async create(createBussinessDto: CreateBussinessDto) {
    try {
      const bussiness = await this.bussinessModel.create(createBussinessDto);
      console.log('--*----BUSINESS CREADO-*-*-');
      this.availabilityService.populateEmptyAgendas(bussiness.id);
      return bussiness;
    } catch (error) {
      if (error instanceof Error) {
        throw new BadRequestException(`Something wrong happend - Check logs`, error.message);
      }
    }
  }
  // encuentra y retorna todos los bussiness
  async findAll() {
    const bussi = await this.bussinessModel.find({});
    return bussi;
  }

  async findOneById(id: string) {
    try {
      const bussiness = await this.bussinessModel.findById(id);
      return bussiness;
    } catch (e) {
      throw new NotFoundException(`Bussiness not found for id: ${e}`);
    }
  }

  async getAppointmentTimeByBusiness(id: string){
    try{
    return await this.bussinessModel.findById(id).select('defaultAppointmentTime').lean().exec();
    }catch(e){
      if(e instanceof Error){
        throw new NotFoundException('Business not found',e);
      }
    }
  }

  async findOneByUserId(id: string){
    try{
      const bussiness = await this.bussinessModel.findOne({userId:id});
      return bussiness;
    }catch (e){
      throw new NotFoundException(`Bussiness not found for User Id: ${id}, ${e}`)
    }
  }

  async findUserIdByBuss(id: string){
    return await this.bussinessModel.findById(id).select('userId -_id').lean().exec();
  }

  async addExtraBussinesInfo(id: string, extraBussinesInfoDto: ExtraBussinessInfoDto){
    try{
      const bussiness = await this.bussinessModel.findByIdAndUpdate(id, extraBussinesInfoDto);
      return bussiness;
    } catch(e){
      throw new NotFoundException(`Bussiness not found for id: ${e}`);
    }
  }

  // encuentra un bussiness de acuerdo al ID o nombre o description
  async findBussinessByTerm(term: string) {
    let bussiness: Bussiness[] | null = null;
    try {
      // buscar por ID
      if (isValidObjectId(term)) {
        bussiness = await this.bussinessModel.findById(term);
      }
      // buscar por nombre
      if (!bussiness) {
        bussiness = await this.bussinessModel.find({
          name: { $regex: term, $options: 'i' },
        });
      }
      // buscar por descripcion
      if (!bussiness || bussiness.length === 0) {
        bussiness = await this.bussinessModel.find({
          description: { $regex: term, $options: 'i' },
        });
      }
      return bussiness;
    } catch (error) {
      if (error instanceof Error) {
        throw new NotFoundException(
          `Not found a bussiness for term: ${term} error: ${error}`,
        );
      }
    }
  }
  // motodo para editar un bussiness
  async update(id: string, updateBussinessDto: UpdateBussinessDto) {
    try {
      const bussiness = await this.bussinessModel.findByIdAndUpdate(id,updateBussinessDto);
      return bussiness;
    } catch (error) {
      if (error instanceof Error) {
        throw new BadRequestException(`Item could not be updated - Check logs`, error.message);
      }
    }
  }

  // metodo para eliminar un bussiness
  // todo deberia poder desabilitar un bussiness tambien
  async remove(id: string) {
    const { deletedCount } = await this.bussinessModel.deleteOne({ _id: id });
    if (deletedCount === 0) {
      throw new NotFoundException(`Requested id: ${id} not found`);
    }
    return true;
  }
  // metodo para SEED llenar el DB
  async fillDBWithData(data: object[]) {
    await this.bussinessModel.insertMany(data);
  }

  // buscar un producto en un bussiness
  async findProductByID(busId: string, productId: string) {
    try{
      const buss = await this.findOneById(busId);
      if(!buss){
        throw new NotFoundException('Business not Found');
      }
      const produc = buss.products.find((item)=> item._id!.toString() === productId);
      return produc;
    }catch(e){
      if(e instanceof Error){
        throw new NotFoundException(`Product not found for id: ${productId}`,e);
      }
    }
    
  }

  // metodo retorna los bussiness, cercanos a 5km de distancia. Debo ingresar la lng *longitud y lat *latitud del customer
  async findNearBussiness(
    findNearBussinessDto: FindNearBussinessDto,
    radioMaximoEnMetros: number = 5000,
  ) {
    const { page = 1, limit = 10, lat, lng } = findNearBussinessDto;
    const elementosAEvitar = (Number(page) - 1) * Number(limit);
    const bussList = await this.bussinessModel
      .find({
        compassGPS: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [lng, lat],
            },
            $maxDistance: radioMaximoEnMetros,
          },
        },
      })
      .skip(elementosAEvitar)
      .limit(Number(limit))
      .exec();
    return bussList;
  }

  async addNewFollower(userId: string, bussId: string) {
    // todo, el documento ya deberia estar creado, solo necesito agregar un nuevo follower, listo
    const follower = await this.followerModel.findById({ bussinessId: bussId });
    if (!follower) {
      const newFollow = await this.followerModel.create({
        bussinessId: bussId,
        userFollower: [userId],
      });
      return newFollow;
    }
    follower.userFollower = [...follower.userFollower, userId];
    await follower.save();
    return `Followers Updated ${userId}`;
  }
}
