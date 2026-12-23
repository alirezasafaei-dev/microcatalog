import Link from 'next/link';
import { notFound } from 'next/navigation';
import { collection } from '../../../lib/showcase';
import { publicMetadata, noIndex } from '../../../lib/site';
import { TextLink } from '@/components/PageIntro';
import SiteIcon from '@/components/SiteIcon';

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => collection.map(({ slug }) => ({ slug }));
export const dynamicParams = false;

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const item = collection.find((p) => p.slug === slug);
  if (!item) return noIndex;
  return {
    ...publicMetadata(
      '/showcase/' + slug,
      item.title + ' در نمونه ویترین',
      item.description || '',
      item.media?.[0].url,
    ),
    ...noIndex,
  };
}

export default async function SampleProduct({ params }: Props) {
  const { slug } = await params;
  const item = collection.find((p) => p.slug === slug);
  if (!item) notFound();
  return (
    <main className="dl-container dl-piece">
      <img alt={item.title} src={item.media?.[0].url} width="960" height="960" />
      <div>
        <Link className="dl-textlink" href="/showcase">
          <SiteIcon name="back" />
          سفال‌خانه
        </Link>
        <h1>{item.title}</h1>
        <p>{item.description}</p>
        <strong>{item.priceAmount.toLocaleString('fa-IR')} ریال</strong>
        <aside className="dl-note">
          این کالا و قیمت آن نمونه‌اند. از این صفحه سفارشی برای فروشنده ثبت نمی‌شود.
        </aside>
        <TextLink href="/guide">راهنمای ساخت ویترین</TextLink>
      </div>
    </main>
  );
}
