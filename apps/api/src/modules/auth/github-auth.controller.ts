import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import { ApiFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../common/decorators/public.decorator.js';
import { GitHubAuthService } from './github-auth.service.js';
import { OAuthStartDto } from './dto/oauth-start.dto.js';
import {
  GITHUB_STATE_COOKIE,
  getGitHubStateCookieOptions,
  getRefreshTokenCookieOptions,
} from './auth-cookie.util.js';

@ApiTags('Authentication')
@Controller('auth/github')
export class GitHubAuthController {
  constructor(private readonly github: GitHubAuthService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Start GitHub sign-in or registration',
    description:
      'Starts the authorization-code flow using a short-lived HttpOnly state cookie and PKCE.',
  })
  @ApiFoundResponse({
    description:
      'Redirect to GitHub, or to the relevant auth page when disabled.',
  })
  async start(@Query() query: OAuthStartDto, @Res() res: Response) {
    const result = await this.github.start(query.intent);
    res.setHeader('Cache-Control', 'no-store');
    if ('cookie' in result && result.cookie)
      res.cookie(
        GITHUB_STATE_COOKIE,
        result.cookie,
        getGitHubStateCookieOptions(),
      );
    res.redirect(302, result.redirectUrl);
  }

  @Public()
  @Get('callback')
  @ApiOperation({
    summary: 'Complete GitHub authorization',
    description:
      'Verifies state and the GitHub account and primary verified email, then sets the normal WorkSphere refresh cookie without exposing tokens in URLs.',
  })
  @ApiFoundResponse({
    description:
      'Redirect to /auth/callback on success, otherwise an auth page with an allowlisted error code.',
  })
  async callback(
    @Query('state') state: unknown,
    @Query('code') code: unknown,
    @Query('error') error: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const cookie: unknown = req.cookies?.[GITHUB_STATE_COOKIE];
    res.clearCookie(GITHUB_STATE_COOKIE, getGitHubStateCookieOptions());
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const result = await this.github.complete(
      cookie,
      state,
      code,
      error,
      req.headers['user-agent'],
      req.ip || req.socket.remoteAddress,
    );
    if (result.refreshToken)
      res.cookie(
        'refreshToken',
        result.refreshToken,
        getRefreshTokenCookieOptions(),
      );
    res.redirect(302, result.redirectUrl);
  }
}
