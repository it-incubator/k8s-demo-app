import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { PodsService } from './pods.service';

@Module({ controllers: [AppController], providers: [PodsService] })
export class AppModule {}
