export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const SMS_PROVIDER = Symbol('SMS_PROVIDER');
export const OTP_CODE_GENERATOR = Symbol('OTP_CODE_GENERATOR');
export const AUTH_CLOCK = Symbol('AUTH_CLOCK');
