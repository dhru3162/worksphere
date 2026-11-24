import type { ConfigService } from '@nestjs/config';

export function getGoogleCallbackUrl(config: ConfigService): string | undefined {
  return (
    config.get<string>('GOOGLE_CALLBACK_URL')?.trim() ||
    config.get<string>('GOOGLE_REDIRECT_URI')?.trim()
  );
}
