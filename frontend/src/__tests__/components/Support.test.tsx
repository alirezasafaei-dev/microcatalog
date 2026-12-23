import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ContactForm from '@/app/contact/ContactForm';
import FollowUp from '@/app/support/FollowUp';
import { sendQuestion, lookupAnswer } from '@/lib/support';

jest.mock('@/lib/support', () => ({
  supportTopics: { catalog: 'ویترین و کالاها' },
  sendQuestion: jest.fn(),
  lookupAnswer: jest.fn(),
}));
const send = jest.mocked(sendQuestion);
const read = jest.mocked(lookupAnswer);
beforeEach(() => {
  jest.resetAllMocks();
});

it('blocks codes in contact text and shows a private receipt only once the server accepts it', async () => {
  send.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ accepted: true });
  render(<ContactForm />);
  const field = screen.getByRole('textbox');
  const submit = screen.getByRole('button', { name: 'ارسال پیام' });
  fireEvent.change(field, { target: { value: 'شماره پیگیری ۱۲۳۴۵۶' } });
  fireEvent.click(submit);
  expect(send).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: 'عکس محصول چطور تغییر می‌کند؟' } });
  fireEvent.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('تأیید نشد');
  const code = send.mock.calls[0][0].receipt;
  expect(code).toMatch(/^[a-f0-9]{32}$/);
  expect(screen.queryByText(code)).toBeNull();
  fireEvent.click(submit);
  expect(await screen.findByText(code)).toBeInTheDocument();
  expect(send.mock.calls[1][0].receipt).toBe(code);
  expect(window.location.href).not.toContain(code);
  expect(JSON.stringify(localStorage)).not.toContain(code);
  expect(screen.getByRole('link', { name: 'پیگیری پیام' })).toHaveAttribute(
    'href',
    '/support#follow-up',
  );
});

it('does not show an old answer after changing a code and renders replies as text', async () => {
  const answer = '<img src="untrusted" /> راهنمای شروع را ببینید.';
  read.mockResolvedValueOnce({ reply: answer, answeredAt: new Date().toISOString() });
  const { container } = render(<FollowUp />);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'A'.repeat(32) } });
  fireEvent.click(screen.getByRole('button', { name: 'دیدن پاسخ' }));
  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent(answer);
  });
  expect(container.querySelector('img')).toBeNull();
  expect(read).toHaveBeenCalledWith('a'.repeat(32));
  fireEvent.change(input, { target: { value: 'invalid' } });
  expect(screen.queryByText(answer)).toBeNull();
  fireEvent.click(screen.getByRole('button'));
  expect(read).toHaveBeenCalledTimes(1);
});
