import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  // Exit right away on SIGTERM (what Kubernetes sends when a Pod is deleted).
  // Without it Node ignores the signal as PID 1 and the Pod hangs for 30 s until it is killed.
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}

bootstrap();
