import { and, eq, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { merchantMembers, merchants, users } from '../../shared/database/schema';
import { normalizeIranianPhone } from '../auth/dto/normalize-phone';

// A store may have editors whose login is not the historical merchant phone.
// This projection is for redaction only. Never include it in a public DTO.
export function privatePhones() {
  // Keep the outer table qualifier even in a single-table Drizzle projection.
  return sql<string[]>`ARRAY[${merchants.phone}] || ARRAY(
    SELECT u.phone FROM ${merchantMembers} AS mm JOIN ${users} AS u ON u.id = mm.user_id
    WHERE mm.merchant_id = ${merchants}.${sql.identifier(merchants.id.name)}
  )`;
}

// Early onboarding used the login number as the default storefront slug.
// Never advertise those URLs, including via products or public host resolution.
export function excludesLogin(column: AnyPgColumn) {
  // Compare digits only, including common local and Persian representations.
  return sql`NOT EXISTS (
    SELECT 1 FROM unnest(${privatePhones()}) AS identity_phone(number)
    WHERE position(right(regexp_replace(identity_phone.number, '[^0-9]', '', 'g'), 10)
      in regexp_replace(translate(${column}, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g')) > 0
  )`;
}

export function publicMerchant() {
  return and(
    eq(merchants.isActive, true),
    eq(merchants.status, 'active'),
    excludesLogin(merchants.slug),
    sql`(${merchants.onboardingCompletedAt} IS NOT NULL OR ${merchants.slug} NOT LIKE 'pending-%')`,
  );
}

function hasPrivateNumber(text: string, phones: string[]) {
  const digits = String(normalizeIranianPhone(text)).replace(/\D/g, '');
  return phones.some((phone) => {
    const login = String(normalizeIranianPhone(phone)).replace(/\D/g, '').slice(-10);
    return login.length >= 10 && digits.includes(login);
  });
}

export function publicText(text: string | null, loginPhones: string[]) {
  return text && !hasPrivateNumber(text, loginPhones) ? text : undefined;
}

export function publicContact(text: string | null, loginPhones: string[]) {
  if (!text || hasPrivateNumber(text, loginPhones)) return undefined;
  const normalized = normalizeIranianPhone(text);
  return typeof normalized === 'string' && /^\+98[1-9]\d{9}$/.test(normalized)
    ? normalized
    : undefined;
}
