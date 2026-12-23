import {
  ArgumentsHost,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('API error privacy', () => {
  function run(error: Error) {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          url: '/public/stores/private-value/orders?contact=private-value',
          route: { path: '/public/stores/:merchantSlug/orders' },
        }),
        getResponse: () => ({ status }),
      }),
    } as unknown as ArgumentsHost;
    try {
      new AllExceptionsFilter().catch(error, context);
      expect(JSON.stringify(logged.mock.calls)).not.toContain('private-value');
      expect(JSON.stringify(json.mock.calls)).not.toContain('private-value');
      return { json, status };
    } finally {
      logged.mockRestore();
    }
  }

  it('does not expose driver messages, stack, raw paths or query strings', () => {
    const { json, status } = run(new Error('SQL params private-value'));
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'INTERNAL_ERROR',
          message: 'Internal server error',
        }),
      }),
    );
  });

  it('redacts private exception messages and details from server-side failures', () => {
    run(
      new InternalServerErrorException({
        message: 'private-value',
        details: { reason: 'private-value' },
      }),
    );
  });

  it('keeps actionable public validation failures without logging request content', () => {
    const { json, status } = run(new BadRequestException('Bad quantity'));
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'VALIDATION_ERROR', message: 'Bad quantity' }),
      }),
    );
  });
});
