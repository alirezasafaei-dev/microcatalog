const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(digit);
    return persianIndex >= 0 ? String(persianIndex) : String(ARABIC_DIGITS.indexOf(digit));
  });
}

export function normalizeIranianPhone(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const normalized = normalizeDigits(value).replace(/[\s()-]/g, '');
  if (/^09\d{9}$/.test(normalized)) {
    return `+98${normalized.slice(1)}`;
  }
  if (/^9\d{9}$/.test(normalized)) {
    return `+98${normalized}`;
  }
  if (/^0098\d{10}$/.test(normalized)) {
    return `+${normalized.slice(2)}`;
  }
  return normalized;
}

export function normalizeOtp(value: unknown): unknown {
  return typeof value === 'string' ? normalizeDigits(value).replace(/\s/g, '') : value;
}
