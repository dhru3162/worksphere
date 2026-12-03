import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {}

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const host = this.configService.getOrThrow<string>('SMTP_HOST');
    const port = Number(this.configService.getOrThrow<string>('SMTP_PORT'));
    const secure = this.configService.get<string>('SMTP_SECURE') === 'true';

    const user = this.configService.getOrThrow<string>('SMTP_USER');
    const password = this.configService.getOrThrow<string>('SMTP_APP_PASSWORD');

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass: password,
      },
    });

    return this.transporter;
  }

  private getSender() {
    const name =
      this.configService.get<string>('SMTP_FROM_NAME') ?? 'WorkSphere';

    const email = this.configService.getOrThrow<string>('SMTP_FROM_EMAIL');

    return {
      name,
      address: email,
    };
  }

  async sendPasswordResetEmail(
    email: string,
    resetToken: string,
  ): Promise<void> {
    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');

    const resetUrl = `${frontendUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(resetToken)}`;

    try {
      await this.getTransporter().sendMail({
        from: this.getSender(),
        to: email,
        subject: 'Reset your WorkSphere password',
        text: `You requested a password reset. Open this link to reset your password: ${resetUrl}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
            <h2>Reset your password</h2>
            <p>We received a request to reset your WorkSphere password.</p>
            <p>
              <a href="${resetUrl}"
                 style="display: inline-block; padding: 12px 20px;
                        background: #2563eb; color: #ffffff;
                        text-decoration: none; border-radius: 6px;">
                Reset Password
              </a>
            </p>
            <p>This link will expire shortly. If you didn't request this,
               you can safely ignore this email.</p>
          </div>
        `,
      });

      this.logger.log(`Password reset email sent to ${email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send password reset email to ${email}`,
        error instanceof Error ? error.stack : String(error),
      );

      throw new Error('Unable to send password reset email.');
    }
  }

  async verifyConnection(): Promise<boolean> {
    try {
      await this.getTransporter().verify();

      this.logger.log('Gmail SMTP connection verified successfully.');

      return true;
    } catch (error) {
      this.logger.error(
        'Gmail SMTP connection verification failed.',
        error instanceof Error ? error.message : String(error),
      );

      return false;
    }
  }

  async sendEmailChangeVerificationEmail(
    email: string,
    verificationToken: string,
  ): Promise<void> {
    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');

    const verificationUrl = `${frontendUrl.replace(/\/$/, '')}/verify-email-change?token=${encodeURIComponent(verificationToken)}`;

    try {
      await this.getTransporter().sendMail({
        from: this.getSender(),
        to: email,
        subject: 'Verify your new WorkSphere email address',
        text: `You requested to change your WorkSphere email address. Verify your new email using this link: ${verificationUrl}`,
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
          <h2>Verify your new email address</h2>
          <p>We received a request to change your WorkSphere email address.</p>
          <p>
            <a href="${verificationUrl}"
               style="display: inline-block; padding: 12px 20px;
                      background: #2563eb; color: #ffffff;
                      text-decoration: none; border-radius: 6px;">
              Verify Email Address
            </a>
          </p>
          <p>This link expires in 30 minutes.</p>
          <p>If you didn't request this change, you can ignore this email.</p>
        </div>
      `,
      });

      this.logger.log(`Email change verification sent to ${email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send email change verification to ${email}`,
        error instanceof Error ? error.stack : String(error),
      );

      throw new Error('Unable to send email change verification.');
    }
  }

  async sendWorkspaceInvitationEmail(
    email: string,
    invite: {
      workspaceName: string;
      inviterName: string;
      role: string;
      inviteUrl: string;
    },
  ): Promise<void> {
    const escape = (value: string) =>
      value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const workspace = escape(invite.workspaceName);
    const inviter = escape(invite.inviterName);
    const role = escape(invite.role.toLowerCase());

    try {
      await this.getTransporter().sendMail({
        from: this.getSender(),
        to: email,
        subject: `${invite.inviterName} invited you to ${invite.workspaceName} on WorkSphere`,
        text: `${invite.inviterName} invited you to join "${invite.workspaceName}" as ${invite.role.toLowerCase()}. Accept the invitation: ${invite.inviteUrl}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
            <h2>You have been invited to ${workspace}</h2>
            <p><strong>${inviter}</strong> invited you to join the
               <strong>${workspace}</strong> workspace as <strong>${role}</strong>.</p>
            <p>
              <a href="${invite.inviteUrl}"
                 style="display: inline-block; padding: 12px 20px;
                        background: #141416; color: #ffffff;
                        text-decoration: none; border-radius: 6px;">
                Accept invitation
              </a>
            </p>
            <p>This invitation expires in 7 days. Sign in or create an account
               with this email address to accept it.</p>
          </div>
        `,
      });

      this.logger.log(`Workspace invitation email sent to ${email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send workspace invitation to ${email}`,
        error instanceof Error ? error.stack : String(error),
      );

      throw new Error('Unable to send workspace invitation email.');
    }
  }
}
