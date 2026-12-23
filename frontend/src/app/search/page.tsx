import CatalogResults from '@/components/CatalogResults';
import PageIntro, { TextLink } from '@/components/PageIntro';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = typeof q === 'string' ? q.trim().slice(0, 100) : '';
  return (
    <PageIntro
      label="کالاهای منتشرشده"
      title="جست‌وجوی محصولات"
      intro="نام کالا را بنویسید یا با لینک فروشنده وارد ویترین خودش شوید."
      wide
    >
      <form className="dl-filter" role="search" action="/search" method="get">
        <label className="dl-search flex-1">
          <input
            name="q"
            aria-label="نام کالا"
            type="search"
            defaultValue={query}
            maxLength={100}
            required
            placeholder="نام کالا"
          />
        </label>
        <button className="dl-btn" type="submit">
          جست‌وجو
        </button>
      </form>
      {query && <CatalogResults key={query} query={query} />}
      <div className="dl-end">
        <TextLink href="/showcase">مرور نمونه‌ویترین</TextLink>
      </div>
    </PageIntro>
  );
}
