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
    startBreak: string;
    @Prop({
        index: true,
    })
    endBreak: string;
}

export const LunchSchema = SchemaFactory.createForClass(LunchEntity);