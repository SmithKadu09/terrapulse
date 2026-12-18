export default function manifest() {
  return {
    name: 'Surakshit Assam',
    short_name: 'Surakshit Assam',
    description: 'Independent flood and drought indicators for the 33 districts of Assam.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f3ee',
    theme_color: '#0b4f6c',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}