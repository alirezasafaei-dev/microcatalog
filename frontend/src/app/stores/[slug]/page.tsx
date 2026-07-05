import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMerchantPublicProfile } from '@/lib/storefront';
import StorefrontClient from './StorefrontClient';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const merchant = await getMerchantPublicProfile(slug);
    return {
      title: merchant.displayName,
      description: merchant.bio || `فروشگاه ${merchant.displayName} در میکروکتالوگ`,
      openGraph: {
        title: merchant.displayName,
        description: merchant.bio || `فروشگاه ${merchant.displayName}`,
        type: 'profile',
      },
    };
  } catch {
    return { title: 'فروشگاه یافت نشد' };
  }
}

export default async function StorePage({ params }: Props) {
  const { slug } = await params;
  let merchant;
  try {
    merchant = await getMerchantPublicProfile(slug);
  } catch {
    notFound();
  }

  return <StorefrontClient merchant={merchant} />;
}
