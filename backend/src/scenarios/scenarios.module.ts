import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ScenariosController } from './scenarios.controller';
import { ScenariosService } from './scenarios.service';
import { Scenario, ScenarioSchema } from './schemas/scenario.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Scenario.name, schema: ScenarioSchema }]),
  ],
  controllers: [ScenariosController],
  providers: [ScenariosService],
  exports: [ScenariosService],
})
export class ScenariosModule {}
