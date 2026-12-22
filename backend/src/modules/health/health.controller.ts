import { Controller, Get, Header, NotFoundException } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { HealthService } from './health.service';
import { HealthLiveResponse, HealthReadyResponse } from './health.types';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('version')
  @Header('Cache-Control', 'no-store')
  @Header('X-Robots-Tag', 'noindex')
  getVersion() {
    const revision = process.env.DOKANLINK_RELEASE_SHA;
    if (!revision || !/^[0-9a-f]{40}$/.test(revision)) throw new NotFoundException();
    return { revision };
  }

  @Get('live')
  @ApiOkResponse({ description: 'Service process is alive' })
  getLive(): HealthLiveResponse {
    return this.healthService.getLive();
  }

  @Get('ready')
  @ApiOkResponse({ description: 'Service dependencies are ready' })
  @ApiServiceUnavailableResponse({ description: 'Service dependencies are not ready' })
  getReady(): Promise<HealthReadyResponse> {
    return this.healthService.getReady();
  }
}
