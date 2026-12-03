import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'node:path';
import {
  FileTemplateEngine,
  MailModule as NestMailModule,
  SmtpTransport,
} from '@nestjs/mail';
import { MailService } from './mail.service.js';

@Module({
  imports: [
    NestMailModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const host = configService.getOrThrow<string>('smtp.host');
        const fromMail = configService.getOrThrow<string>('smtp.fromMail');
        const mailPassword = configService.getOrThrow<string>('smtp.mailPassword');
        const port = configService.getOrThrow<string>('smtp.port');

        return {
          transport: new SmtpTransport({
            url: `smtp://${encodeURIComponent(fromMail)}:${encodeURIComponent(mailPassword)}@${host}:${port}`,
            pool: true,
          }),
          templates: new FileTemplateEngine({
            dir: join(import.meta.dirname, 'templates'),
          }),
          from: fromMail,
        };
      },
    }),
  ],
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
