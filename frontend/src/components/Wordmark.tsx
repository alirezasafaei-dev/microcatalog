import Link from 'next/link';

export default function Wordmark() {
  return (
    <Link className="dl-wordmark" href="/" aria-label="دکان‌لینک، خانه">
      <img alt="" src="/favicon.svg" height="42" width="42" />
      <span>دکان‌لینک</span>
    </Link>
  );
}
