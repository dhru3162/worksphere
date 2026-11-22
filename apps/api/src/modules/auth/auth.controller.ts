import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

import { Public } from '../../common/decorators/public.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';

const getRefreshTokenCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ResponseMessage('Account registered successfully')
  @ApiOperation({
    summary: 'Register a new user',
    description: 'Creates a new WorkSphere user account.',
  })
  @ApiCreatedResponse({ description: 'User registered successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid registration information.' })
  @ApiConflictResponse({ description: 'Email is already registered.' })
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Login successful')
  @ApiOperation({
    summary: 'Login user',
    description: 'Validates user credentials and sets HttpOnly refresh cookie.',
  })
  @ApiOkResponse({ description: 'Credentials validated successfully.' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password.' })
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userAgent = req.headers['user-agent'] as string | undefined;
    const ipAddress = req.ip || req.socket.remoteAddress;

    const result = await this.authService.login(loginDto, userAgent, ipAddress);

    // Set secure HttpOnly refresh token cookie
    res.cookie(
      'refreshToken',
      result.refreshToken,
      getRefreshTokenCookieOptions(),
    );

    // Return accessToken and user info (omit raw refreshToken from body)
    return {
      accessToken: result.accessToken,
      tokenType: result.tokenType,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Token refreshed successfully')
  @ApiOperation({
    summary: 'Refresh access token',
    description:
      'Validates HttpOnly refresh cookie and rotates the refresh token.',
  })
  @ApiOkResponse({ description: 'Access token successfully renewed.' })
  @ApiUnauthorizedResponse({ description: 'Invalid or expired refresh token.' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies?.['refreshToken'];
    try {
      const result = await this.authService.refresh(rawRefreshToken);

      res.cookie(
        'refreshToken',
        result.refreshToken,
        getRefreshTokenCookieOptions(),
      );

      return {
        accessToken: result.accessToken,
        tokenType: result.tokenType,
        expiresIn: result.expiresIn,
        user: result.user,
      };
    } catch (error) {
      // Clear cookie on refresh failure
      res.clearCookie('refreshToken', { path: '/' });
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Logged out successfully')
  @ApiOperation({
    summary: 'Logout current session',
    description: 'Revokes the current session and clears the refresh cookie.',
  })
  @ApiOkResponse({ description: 'Logged out successfully.' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies?.['refreshToken'];
    res.clearCookie('refreshToken', { path: '/' });
    return this.authService.logout(rawRefreshToken);
  }

  @ApiBearerAuth()
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('All sessions revoked successfully')
  @ApiOperation({
    summary: 'Logout all devices',
    description: 'Revokes all active sessions for the authenticated user.',
  })
  @ApiOkResponse({ description: 'All sessions revoked successfully.' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized request.' })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.clearCookie('refreshToken', { path: '/' });
    return this.authService.logoutAll(user.id);
  }

  @ApiBearerAuth()
  @Get('me')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('User profile retrieved successfully')
  @ApiOperation({
    summary: 'Get current authenticated user',
    description: 'Returns profile details of the authenticated user.',
  })
  @ApiOkResponse({ description: 'User profile retrieved successfully.' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized request.' })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user.id);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Password reset request processed')
  @ApiOperation({
    summary: 'Request password reset',
    description: 'Sends a secure reset token link to the specified email.',
  })
  @ApiOkResponse({ description: 'Instructions sent if account exists.' })
  forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.authService.forgotPassword(forgotPasswordDto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Password reset successfully')
  @ApiOperation({
    summary: 'Reset account password',
    description: 'Verifies reset token and updates password.',
  })
  @ApiOkResponse({ description: 'Password reset successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid or expired reset token.' })
  resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
    );
  }
}
