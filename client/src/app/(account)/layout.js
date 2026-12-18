import AuthGate from '@/components/AuthGate';
import SiteShell from '@/components/SiteShell';

export default function AccountLayout({ children }) {
  return (
    <AuthGate>
      <SiteShell>
        <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
      </SiteShell>
    </AuthGate>
  );
}