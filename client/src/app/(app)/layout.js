import AuthGate from '@/components/AuthGate';
import Shell from '@/components/Shell';

export default function AppLayout({ children }) {
  return (
    <AuthGate>
      <Shell>{children}</Shell>
    </AuthGate>
  );
}