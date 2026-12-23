import { redirect } from 'next/navigation';
export default function SignupPage(): never {
  redirect(
    process.env.NEXT_PUBLIC_DOKANLINK_PUBLIC_SIGNUP === 'true'
      ? '/admin/login?signup=1'
      : '/admin/login',
  );
}
