'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import Icon from '@/components/ui/Icon';
import Menu from '@/components/ui/Menu';
import { useGlide } from '@/lib/motion';
import { useAuth } from '@/context/AuthContext';

const REPO = 'https://github.com/SmithKadu09/terrapulse';
const EASE = 'cubic-bezier(.3,.9,.3,1)';

const NAV = [
  { href: '/map', label: 'Map', icon: 'map' },
  { href: '/history', label: 'History', icon: 'chart' },
  { href: '/analyses', label: 'Analyse', icon: 'drop' },
  { href: '/assistant', label: 'Analyst', icon: 'chat' },
  { href: '/reports', label: 'Reports', icon: 'doc' },
];

const activeFor = (path) =>
  NAV.find((n) => path === n.href || path.startsWith(n.href + '/'))?.href ?? null;

function Account() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  if (loading) return <div className="h-9 w-24" aria-hidden="true" />;
  if (!user) {
    return (
      <div className="flex items-center gap-1">
        <Link href="/login" className="rounded-md px-3 py-1.5 text-sm font-medium text-ink-2 hover:text-ink">
          Log in
        </Link>
        <Link
          href="/register"
          className="hidden rounded-md bg-brand px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-brand-ink sm:inline-block"
        >
          Create account
        </Link>
      </div>
    );
  }

  const initials = user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <Menu
      label="Account menu"
      placement="down-right"
      header={
        <>
          <p className="text-sm font-semibold">{user.name}</p>
          <p className="text-xs text-muted">{user.email}</p>
        </>
      }
      items={[
        { label: 'My analyses', href: '/analyses' },
        { label: 'Reports', href: '/reports' },
        { label: 'Log out', onSelect: () => { logout(); router.push('/'); } },
      ]}
      trigger={
        <span className="flex items-center gap-1.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
            {initials}
          </span>
          <Icon name="chevron" className="h-4 w-4 text-muted" />
        </span>
      }
    />
  );
}

function DesktopNav({ activeKey }) {
  const { wrap, ref, pill } = useGlide(activeKey);
  return (
    <nav aria-label="Primary" className="hidden md:block">
      <div ref={wrap} className="relative flex items-center gap-1">
        {pill && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 rounded-md bg-brand-tint"
            style={{ width: pill.w, transform: `translateX(${pill.x}px)`, transition: `transform 320ms ${EASE}, width 320ms ${EASE}` }}
          />
        )}
        {NAV.map((n) => (
          <Link
            key={n.href}
            ref={ref(n.href)}
            href={n.href}
            aria-current={n.href === activeKey ? 'page' : undefined}
            className={`relative z-10 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              n.href === activeKey ? 'text-brand-ink' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {n.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function BottomNav({ activeKey }) {
  const { wrap, ref, pill } = useGlide(activeKey);
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div ref={wrap} className="relative mx-auto grid max-w-xl grid-cols-5">
        {pill && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1.5 h-7 w-14 rounded-full bg-brand-tint"
            style={{ transform: `translateX(${pill.x + pill.w / 2 - 28}px)`, transition: `transform 320ms ${EASE}` }}
          />
        )}
        {NAV.map((n) => {
          const on = n.href === activeKey;
          return (
            <Link
              key={n.href}
              ref={ref(n.href)}
              href={n.href}
              aria-current={on ? 'page' : undefined}
              className={`relative z-10 flex flex-col items-center pb-2 pt-1.5 ${on ? 'text-brand-ink' : 'text-muted'}`}
            >
              <span className="flex h-7 w-14 items-center justify-center">
                <Icon name={n.icon} />
              </span>
              <span className="mt-0.5 text-[11px] font-medium leading-none">{n.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 pb-28 text-sm leading-relaxed text-ink-2 md:grid-cols-[1.2fr_1fr] md:pb-8">
        <p>
          Surakshit Assam is an independent project. It is not affiliated with the Government of Assam, ASDMA or
          IMD, and it does not issue forecasts or warnings. For warnings use IMD, ASDMA and CWC.
        </p>
        <p>
          Data: Sentinel-1, MODIS and SRTM (ESA, NASA), CHIRPS (UCSB Climate Hazards Center), geoBoundaries. Map
          tiles &copy; OpenStreetMap contributors.{' '}
          <a href={REPO} className="font-medium text-brand underline underline-offset-2">Source code</a>.
        </p>
      </div>
    </footer>
  );
}

export default function SiteShell({ children }) {
  const pathname = usePathname();
  const activeKey = activeFor(pathname);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
          <div className="flex items-center gap-8">
            <Link href="/" aria-label="Surakshit Assam, home"><Logo /></Link>
            <DesktopNav activeKey={activeKey} />
          </div>
          <Account />
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <Footer />
      <BottomNav activeKey={activeKey} />
    </div>
  );
}