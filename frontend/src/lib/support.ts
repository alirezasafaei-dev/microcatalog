import { fetchApi } from './api';
import { fetchAuthApi } from './api-auth';

export const supportTopics = {
  login: 'ورود فروشنده',
  catalog: 'ویترین و کالاها',
  orders: 'پیگیری سفارش',
  privacy: 'حریم خصوصی',
  other: 'سایر موارد',
} as const;
export type SupportTopic = keyof typeof supportTopics;
export interface SupportMessage {
  id: string;
  topic: SupportTopic;
  question: string;
  createdAt: string;
}
export type SupportStatus = { reply: string | null; answeredAt: string | null };

export function sendQuestion(body: { topic: SupportTopic; question: string; receipt: string }) {
  return fetchApi<{ accepted: boolean }>('/public/support', {
    method: 'POST',
    body: JSON.stringify(body),
    cache: 'no-store',
  });
}
export function lookupAnswer(receipt: string) {
  return fetchApi<SupportStatus>('/public/support/track', {
    method: 'POST',
    body: JSON.stringify({ receipt }),
    cache: 'no-store',
  });
}
export function supportAccess() {
  return fetchAuthApi<{ enabled: boolean }>('/admin/support/access', { cache: 'no-store' });
}
export function getInbox() {
  return fetchAuthApi<{ items: SupportMessage[] }>('/admin/support', { cache: 'no-store' });
}
export function answerQuestion(id: string, reply: string) {
  return fetchAuthApi<{ answered: boolean }>('/admin/support/' + encodeURIComponent(id), {
    method: 'PATCH',
    body: JSON.stringify({ reply }),
  });
}
