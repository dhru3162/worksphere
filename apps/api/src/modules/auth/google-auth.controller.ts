import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import { ApiFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../common/decorators/public.decorator.js';
import { GoogleAuthService } from './google-auth.service.js';
import { GoogleAuthStartDto } from './dto/google-auth-start.dto.js';
import {
  GOOGLE_STATE_COOKIE,
  getGoogleStateCookieOptions,
  getRefreshTokenCookieOptions,
} from './auth-cookie.util.js';

@ApiTags('Authentication')
@Controller('auth/google')
export class GoogleAuthController {
  constructor(private readonly googleAuth: GoogleAuthService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Start Google sign-in or registration',
    description:
      'Sets a short-lived HttpOnly state cookie and redirects to Google with state, nonce and PKCE.',
  })
  @ApiFoundResponse({
    description:
      'Redirect to Google, or to the frontend with a configuration error.',
  })
  async start(@Query() query: GoogleAuthStartDto, @Res() res: Response) {
    const result = await this.googleAuth.start(query.intent);
    res.setHeader('Cache-Control', 'no-store');
    if ('cookie' in result && result.cookie) {
      res.cookie(
        GOOGLE_STATE_COOKIE,
        result.cookie,
        getGoogleStateCookieOptions(),
      );
    }
    res.redirect(302, result.redirectUrl);
  }

  @Public()
  @Get('callback')
  @ApiOperation({
    summary: 'Complete Google authorization',
    description:
      'Validates state and Google identity, creates the normal WorkSphere session and redirects without exposing tokens in URLs.',
  })
  @ApiFoundResponse({
    description:
      'Redirect to /auth/callback on success, or the relevant auth page with a safe error code.',
  })
  async callback(
    @Query('state') state: unknown,
    @Query('code') code: unknown,
    @Query('error') error: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const cookie: unknown = req.cookies?.[GOOGLE_STATE_COOKIE];
    // Consume the browser's pending flow on every callback, including cancellation.
    res.clearCookie(GOOGLE_STATE_COOKIE, getGoogleStateCookieOptions());
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const result = await this.googleAuth.complete(
      cookie,
      state,
      code,
      error,
      req.headers['user-agent'],
      req.ip || req.socket.remoteAddress,
    );
    if (result.refreshToken) {
      res.cookie(
        'refreshToken',
        result.refreshToken,
        getRefreshTokenCookieOptions(),
      );
    }
    res.redirect(302, result.redirectUrl);
  }
}
