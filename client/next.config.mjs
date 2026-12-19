/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // the browser calls /api/... on the same origin, Next forwards it to Express
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.API_URL || 'http://127.0.0.1:5000'}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;