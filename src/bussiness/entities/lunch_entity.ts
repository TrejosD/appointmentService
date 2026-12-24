import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";

@Schema({_id: false})
export class LunchEntity {
    @Prop({
        index: true,
    })
    breakLabel: string;
    @Prop({
        index: true,
    })
    startBreak: Date;
    @Prop({
        index: true,
    })
    endBreak: Date;
}

export const LunchSchema = SchemaFactory.createForClass(LunchEntity);