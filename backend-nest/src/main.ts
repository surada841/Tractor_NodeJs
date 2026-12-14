import 'dotenv/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ProblemDetailExceptionFilter } from './common/problem-detail.filter';
import { loadAppConfig } from './config/app.config';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const cfg = loadAppConfig();
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.enableShutdownHooks();

  app.enableCors({
    origin: cfg.cors.allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-Id', 'X-Razorpay-Signature'],
    exposedHeaders: ['X-Request-Id', 'Content-Disposition'],
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new ProblemDetailExceptionFilter());

  if (process.env.SWAGGER_ENABLED !== 'false') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Tractor Expo SaaS API')
      .setDescription('Multi-tenant SaaS backend for Tractor Expo (Node.js + NestJS + Prisma)')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('swagger-ui.html', app, document, {
      jsonDocumentUrl: 'v3/api-docs',
    });
  }

  await app.listen(cfg.port, '0.0.0.0');
  logger.log(`Tractor Expo NestJS backend listening on port ${cfg.port}`);
}

bootstrap();
