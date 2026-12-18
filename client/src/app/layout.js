import '@fontsource-variable/public-sans';
import '@fontsource-variable/source-serif-4';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

export const metadata = {
  title: {
    default: 'Surakshit Assam - flood and drought indicators',
    template: '%s | Surakshit Assam',
  },
  description:
    'Independent flood and drought indicators for the 33 districts of Assam, built from free satellite and rainfall data.',
  applicationName: 'Surakshit Assam',
  appleWebApp: { capable: true, title: 'Surakshit Assam', statusBarStyle: 'default' },
};

export const viewport = {
  themeColor: '#0b4f6c',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}