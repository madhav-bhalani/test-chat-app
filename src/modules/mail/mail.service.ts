import { Injectable } from '@nestjs/common';
import { Mailer, type MailSendOptions, type MailSendResult } from '@nestjs/mail';

@Injectable()
export class MailService {
  constructor(private readonly mailer: Mailer) {}

  async send(message: MailSendOptions): Promise<MailSendResult> {
    return this.mailer.send(message);
  }
}
