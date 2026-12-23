import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe, Logger, LogLevel } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { join } from 'path';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import { AppModule } from './app.module';
import { TransformResponseInterceptor } from './shared/interceptors/transform-response.interceptor';
import { AllExceptionsFilter } from './shared/filters/all-exceptions.filter';
import { CorrelationIdMiddleware } from './shared/middleware/correlation-id.middleware';

async function bootstrap(): Promise<void> {
  const isProduction = process.env.NODE_ENV === 'production';

  // Configure structured logging
  const _logLevels: LogLevel[] = isProduction
    ? ['error', 'warn', 'log']
    : ['error', 'warn', 'log', 'debug', 'verbose'];
  void _logLevels;

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: WinstonModule.createLogger({
      levels: winston.config.npm.levels,
      level: isProduction ? 'info' : 'debug',
      format: isProduction
        ? winston.format.combine(
            winston.format.timestamp(),
            winston.format.errors({ stack: true }),
            winston.format.json(),
          )
        : winston.format.combine(
            winston.format.timestamp(),
            winston.format.errors({ stack: true }),
            winston.format.colorize(),
            winston.format.printf(
              ({ timestamp, level, message, context, stack, correlationId }) => {
                const cid = correlationId ? `[${correlationId}] ` : '';
                return `${timestamp} ${cid}[${context || 'Bootstrap'}] ${level}: ${message}${stack ? '\n' + stack : ''}`;
              },
            ),
          ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error',
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
        new winston.transports.File({
          filename: 'logs/combined.log',
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
      ],
    }),
  });

  const logger = new Logger('Bootstrap');

  // ── Security ──────────────────────────────────────────────
  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.enableCors({
    origin: isProduction ? (process.env.FRONTEND_URL || `https://${process.env.BASE_DOMAIN}`) : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-ID'],
  });

  app.use(compression());

  // ── Static File Serving (uploads) ────────────────────────
  const uploadDir = process.env.UPLOAD_DIR || 'uploads';
  app.useStaticAssets(join(process.cwd(), uploadDir), { prefix: `/${uploadDir}` });

  // ── Correlation ID Middleware ─────────────────────────────
  const correlationIdMiddleware = new CorrelationIdMiddleware();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.use((req: any, res: any, next: any) => correlationIdMiddleware.use(req, res, next));

  // ── Validation ───────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      disableErrorMessages: isProduction, // Hide detailed errors in production
    }),
  );

  // ── Global Filters ───────────────────────────────────────
  app.useGlobalFilters(new AllExceptionsFilter());

  // ── Global Interceptors ──────────────────────────────────
  app.useGlobalInterceptors(new TransformResponseInterceptor());

  // ── API Prefix ───────────────────────────────────────────
  const apiPrefix = process.env.API_PREFIX ?? 'api/v1';
  app.setGlobalPrefix(apiPrefix);

  // ── Swagger ──────────────────────────────────────────────
  if (!isProduction) {
    const config = new DocumentBuilder()
      .setTitle('Microcatalog API')
      .setDescription('Microcatalog — Modular Monolith API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup(`${apiPrefix}/docs`, app, document);
  }

  // ── Start ────────────────────────────────────────────────
  const port = process.env.PORT ?? 3000;
  if (process.env.BIND_ADDRESS) await app.listen(port, process.env.BIND_ADDRESS);
  else await app.listen(port);
  logger.log(`🚀 Application running on port ${port}`);
  logger.log(`📚 Environment: ${process.env.NODE_ENV || 'development'}`);
  if (!isProduction) {
    logger.log(`📖 API Documentation: http://localhost:${port}/${apiPrefix}/docs`);
  }
}

void bootstrap();
