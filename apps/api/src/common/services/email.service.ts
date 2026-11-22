import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  async sendPasswordResetEmail(email: string, resetToken: string): Promise<void> {
    const resetUrl = `http://localhost:3000/reset-password?token=${resetToken}`;
    this.logger.log(`[PASSWORD RESET] Email to: ${email}`);
    this.logger.log(`[PASSWORD RESET] Reset URL: ${resetUrl}`);
  }
}
