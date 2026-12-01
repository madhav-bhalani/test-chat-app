import { Injectable } from '@nestjs/common';
import { Mailer, type MailMessage, type MailTransportResult } from '@nestjs/mail';

@Injectable()
export class MailService {
  constructor(private readonly mailer: Mailer) {}

  async send(message: MailMessage): Promise<MailTransportResult> {
    return this.mailer.send(message);
  }
}
