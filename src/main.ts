import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { join } from 'path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { PrismaService } from './common/database/prisma.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);
  const prismaService = app.get(PrismaService);

  const nodeEnv = configService.get<string>('nodeEnv', 'development');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: nodeEnv === 'production' ? [] : null,
        },
      },
    }),
  );
  const staticAssetsPath =
    nodeEnv === 'production'
      ? join(__dirname, 'public')
      : join(process.cwd(), 'src', 'public');
  app.useStaticAssets(staticAssetsPath, {
    setHeaders: (response) => {
      response.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');
    },
  });
  app.enableCors({
    origin: configService.get<string[]>('corsOrigin', ['http://localhost:3000']),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  await prismaService.enableShutdownHooks(app);

  const port = configService.get<number>('port', 3000);
  const host = configService.get<string>('host', '0.0.0.0');
  await app.listen(port, host);
  console.log(`Student management API listening on http://${host}:${port}`);
}

void bootstrap();
