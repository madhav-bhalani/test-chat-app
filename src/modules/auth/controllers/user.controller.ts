import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import { RandomUsernameGenerated } from '@test-chat-app/utils/string.constants.js';
import { UserService } from '../../user/services/user.service.js';
import { TempTokenAuth } from '../decorators/temp-token-auth.decorator.js';
import {
  TempTokenAuthGuard,
  type TempTokenRequest,
} from '../guards/temp-token-auth.guard.js';

@Controller('api/v1/user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @TempTokenAuth()
  @UseGuards(TempTokenAuthGuard)
  @Get('random-username')
  async getRandomUsername(@Req() request: TempTokenRequest) {
    const username = await this.userService.getRandomUsername(
      request.tempToken!.signupSessionId,
    );

    return ResponseHandler.sendResponse(RandomUsernameGenerated, { username });
  }
}
