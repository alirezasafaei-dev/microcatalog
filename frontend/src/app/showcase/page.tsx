import PageIntro, { TextLink } from '@/components/PageIntro';
import { pageMetadata } from '@/lib/site';
import ShowcaseGrid from './ShowcaseGrid';

export const metadata = pageMetadata('/showcase');

export default function Showcase() {
  return (
    <PageIntro
      label="نمونه ویترین"
      title="سفال‌خانه"
      intro="مجموعه‌ای از سفال‌های رنگی برای خانه و میز پذیرایی. کالاها و قیمت‌های این ویترین نمونه‌اند و سفارش نمی‌پذیرند."
      wide
    >
      <ShowcaseGrid />
      <div className="dl-end">
        <TextLink href="/how-it-works">سفارش در ویترین فروشنده چطور ثبت می‌شود؟</TextLink>
      </div>
    </PageIntro>
  );
}
