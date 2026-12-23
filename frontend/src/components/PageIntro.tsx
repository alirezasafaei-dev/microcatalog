import Link from 'next/link';
import SiteIcon from './SiteIcon';

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link className="dl-textlink" href={href}>
      {children}
      <SiteIcon name="arrow" size={19} />
    </Link>
  );
}

export default function PageIntro({
  label,
  title,
  intro,
  children,
  wide = false,
}: {
  label: string;
  title: string;
  intro: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <main className={'dl-container dl-article' + (wide ? ' dl-wide' : '')}>
      <header className="dl-intro">
        <div className="dl-kicker">{label}</div>
        <h1>{title}</h1>
        <p>{intro}</p>
      </header>
      {children}
    </main>
  );
}
