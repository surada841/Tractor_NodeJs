import { Body, Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNotBlank } from '../common/validators';

class ClientLogInput {
  @IsNotBlank()
  level!: string;

  @IsNotBlank()
  message!: string;

  @IsNotBlank()
  route!: string;

  stack?: string;
}

@ApiTags('Client Logs')
@Controller('api/client-logs')
export class ClientLogController {
  private readonly logger = new Logger(ClientLogController.name);

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  ingest(@Body() input: ClientLogInput): void {
    const safeMsg = (input.message || '').replace(/[\n\r]/g, ' ');
    if ((input.level || '').toUpperCase() === 'ERROR') {
      this.logger.error(`FE_CLIENT_LOG route=${input.route} message=${safeMsg}`);
    } else {
      this.logger.warn(`FE_CLIENT_LOG route=${input.route} message=${safeMsg}`);
    }
  }
}
