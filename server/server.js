import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { ensureRegions } from './services/seedRegions.js';

try {
  await connectDB();
  const seeded = await ensureRegions();
  if (seeded) console.log(`Seeded ${seeded.total} districts`);

  const server = app.listen(env.port, () =>
    console.log(`API running on http://localhost:${env.port}/api/v1`)
  );
  // Node closes idle keep-alive sockets after 5 s by default; proxies that reuse them hit ECONNRESET
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
} catch (err) {
  console.error('Failed to start server:', err.message);
  process.exit(1);
}