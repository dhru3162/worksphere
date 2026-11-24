import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { UsersService } from './users.service.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { SearchUsersDto } from './dto/search-users.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { RequestEmailChangeDto } from './dto/request-email-change.dto.js';
import { VerifyEmailChangeDto } from './dto/verify-email-change.dto.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { DeactivateAccountDto } from './dto/deactivate-account.dto.js';
import { FileInterceptor } from '@nestjs/platform-express';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ResponseMessage('User profile retrieved successfully')
  @ApiOperation({ summary: 'Get authenticated user profile' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user);
  }

  @Patch('me')
  @ResponseMessage('Profile updated successfully')
  @ApiOperation({ summary: 'Update authenticated user profile' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(user, dto);
  }

  @Patch('me/password')
  @ResponseMessage('Password changed successfully')
  @ApiOperation({ summary: 'Change authenticated user password' })
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(
      user.id,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Post('me/email/change-request')
  @ResponseMessage('Email change verification requested successfully')
  @ApiOperation({ summary: 'Request an email address change' })
  requestEmailChange(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RequestEmailChangeDto,
  ) {
    return this.usersService.requestEmailChange(user.id, dto);
  }

  @Post('email/verify')
  @Public()
  @ResponseMessage('Email address verified successfully')
  @ApiOperation({ summary: 'Verify a new email address' })
  verifyEmailChange(@Body() dto: VerifyEmailChangeDto) {
    return this.usersService.verifyEmailChange(dto.token);
  }

  @Get(':id')
  @ResponseMessage('User profile retrieved successfully')
  @ApiOperation({ summary: 'Get user profile by ID' })
  @ApiParam({
    name: 'id',
    description: 'User ID',
  })
  getPublicProfile(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.usersService.getPublicProfile(id, user.id);
  }

  @Get()
  @ResponseMessage('Users retrieved successfully')
  @ApiOperation({ summary: 'Search users with pagination' })
  searchUsers(
    @Query() dto: SearchUsersDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.usersService.searchUsers(dto, user.id);
  }

  @Patch('me/deactivate')
  @ResponseMessage('Account deactivated successfully')
  @ApiOperation({ summary: 'Deactivate authenticated user account' })
  deactivateAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DeactivateAccountDto,
  ) {
    return this.usersService.deactivateAccount(user.id, dto);
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ResponseMessage('Profile picture uploaded successfully')
  @ApiOperation({ summary: 'Upload or replace profile picture' })
  uploadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.usersService.uploadAvatar(user.id, file);
  }

  @Delete('me/avatar')
  @ResponseMessage('Profile picture removed successfully')
  @ApiOperation({ summary: 'Remove profile picture' })
  removeAvatar(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.removeAvatar(user.id);
  }
}
