import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { MongoServerError } from 'mongodb';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import { User, UserDocument } from './entities/user.entity';
import * as bcrypt from 'bcrypt';
import { LoginUserDto, CreateUserDto } from './dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

// todo necesito importar el AuthModule, en todos los modulos que necesito la autentificacion

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {}
  // metodo para crear un usuario nuevo
  async create(createUserDto: CreateUserDto): Promise<any> {
    try {
      // mediante desextructuracion sacamos el valor del password
      const { password, ...userData } = createUserDto;
      // luego incertamos el password al create el USer, pero lo pasamos por el hashSync para encriptarla
      const user = await this.userModel.create({
        ...userData,
        password: bcrypt.hashSync(password, 10),
      });
      return {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        password: user.password,
        roles: user.roles,
        token: this.getJwToken({ id: user.id }),
      };
    } catch (error) {
      console.log('-*******----ERROR--**-*-*');
      console.log(error);
      if(error instanceof MongoServerError){
        console.log('----MONGO AHORA SI-----');
        console.log(error.code);
        console.log(error.message);
      }
      if(error instanceof MongoServerError && error.code == 11000 ){
        console.log('MONGO ERROR*-*-*-*-******');
        console.log(error.code);
        throw new BadRequestException(`Mail already exist ${createUserDto.email}`);
      }
      if (error instanceof Error) {
        
      }
      console.log(error);
    }
  }
  // metodo revisa si el usuario esta autenticado, y entrega un nuevo token
  checkStatus(user: User) {
    const { _id, password, email, fullName, roles } = user;
    return {
      _id,
      fullName,
      email,
      password,
      token: this.getJwToken({ id: user._id.toHexString() }),
      roles,
    };
  }

  // metodo para hacer el login del usuario
  async login(loginUserDto: LoginUserDto) {
    // tomamos los datos del login
    const { password, email } = loginUserDto;
    // buscamos el user
    const user = await this.userModel.findOne({ email });
    // si el user no se encuentra, el email no es valido
    if (!user) {
      throw new UnauthorizedException('Credentials are not valid (email)');
    }
    // si la contraseña no es correcta, contraseña invalida
    if (!bcrypt.compareSync(password, user.password)) {
      throw new UnauthorizedException('Credentials are not valid (password)');
    }
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      password: user.password,
      roles: user.roles,
      token: this.getJwToken({ id: user.id }),
    };
  }
  // metodo genera un JWToken
  private getJwToken(payload: JwtPayload) {
    const token = this.jwtService.sign(payload);
    return token;
  }

  async getUserById(id: string) {
    const user = await this.userModel.findById(id);
    console.log(user);
    return user;
  }
}
