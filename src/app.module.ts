import { Module, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ConfigModule, ConfigService } from '@nestjs/config';
import configuration from './config/configuration.js';
import { existsSync } from 'node:fs';
import { ApiKeyMiddleware } from './libs/middlewares/api-key.middleware.js';
import { join } from 'node:path';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { RedisModule } from './modules/redis/redis.module.js';
export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: '.env',
      isGlobal: true,
      load: [configuration],
    }),
    PrismaModule,
    RedisModule,
    AuthModule,
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        appKey: configService.getOrThrow<string>('observe.appKey'),
        appSecret: configService.getOrThrow<string>('observe.appSecret'),
        serviceId: 'test-chat-app',
        forwardLogs: true,
        redaction: {
          enabled: true,
          keys: ['authorization', 'cookie', 'password', 'token', 'accessToken', 'refreshToken'],
        },
      })
    }),
    ServeStaticModule.forRoot({
      rootPath: existsSync(join(import.meta.dirname, 'public'))
        ? join(import.meta.dirname, 'public')
        : join(import.meta.dirname, '..', 'src', 'public'),
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(ApiKeyMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
