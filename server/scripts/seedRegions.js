import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { seedRegions } from '../services/seedRegions.js';

await mongoose.connect(env.mongoUri);
const r = await seedRegions();
console.log(`Upserted ${r.upserted}, updated ${r.modified}. Regions in DB: ${r.total}`);
await mongoose.disconnect();