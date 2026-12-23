import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AuthForm from '@/components/AuthForm';
import { requestOtp, verifyOtp } from '@/lib/auth';

jest.mock('@/lib/auth', () => ({ requestOtp: jest.fn(), verifyOtp: jest.fn() }));

const request = jest.mocked(requestOtp);
const verify = jest.mocked(verifyOtp);

beforeEach(() => {
  jest.resetAllMocks();
});

function enterPhone(onSuccess: () => void = () => {}) {
  render(<AuthForm title="ورود" onSuccess={onSuccess} />);
  fireEvent.change(screen.getByLabelText('شماره موبایل'), { target: { value: '09000000071' } });
}

it('requests delivery and waits for the user to type the received code', async () => {
  request.mockResolvedValue({ success: true, message: 'sent' });
  verify.mockResolvedValue({} as Awaited<ReturnType<typeof verifyOtp>>);
  const onSuccess = jest.fn();
  enterPhone(onSuccess);
  fireEvent.click(screen.getByRole('button', { name: 'ارسال کد ورود' }));
  const input = await screen.findByLabelText('کد تأیید');
  expect(request).toHaveBeenCalledWith('09000000071');
  expect(verify).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: '654321' } });
  fireEvent.click(screen.getByRole('button', { name: 'تأیید و ادامه' }));
  await waitFor(() => {
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
  expect(verify).toHaveBeenCalledWith('09000000071', '654321');
});

it('never sends a message or verifies when changing an existing code back to the phone step', () => {
  enterPhone();
  fireEvent.click(screen.getByRole('button', { name: 'کد ورود دارم' }));
  expect(screen.getByLabelText('کد تأیید')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'تغییر شماره موبایل' }));
  expect(screen.getByLabelText('شماره موبایل')).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
  expect(verify).not.toHaveBeenCalled();
});

it('keeps the phone form available when actual delivery fails', async () => {
  request.mockRejectedValue(new Error('provider unavailable'));
  enterPhone();
  fireEvent.click(screen.getByRole('button', { name: 'ارسال کد ورود' }));
  await screen.findByText(/ارسال کد انجام نشد/);
  expect(screen.queryByLabelText('کد تأیید')).toBeNull();
  expect(verify).not.toHaveBeenCalled();
});

it('requires acceptance of terms before requesting a code for public signup', async () => {
  request.mockResolvedValue({ success: true, message: 'sent' });
  render(<AuthForm title="ورود" onSuccess={() => {}} allowRegistration />);
  fireEvent.click(screen.getByRole('button', { name: 'ساخت فروشگاه جدید' }));
  fireEvent.change(screen.getByLabelText('شماره موبایل'), { target: { value: '09000000071' } });
  const button = screen.getByRole('button', { name: 'ارسال کد ورود' });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(button);
  await screen.findByLabelText('کد تأیید');
  expect(request).toHaveBeenCalledWith('09000000071', { register: true, acceptedTerms: true });
});
