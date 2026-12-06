import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { area } from '@turf/area';
import { centroid } from '@turf/centroid';
import { env } from '../config/env.js';
import Region from '../models/Region.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(here, '../../ml-service/data/assam_districts.geojson');
const geojson = JSON.parse(fs.readFileSync(file, 'utf8'));

await mongoose.connect(env.mongoUri);

const ops = geojson.features.map((f) => {
  const name = f.properties.shapeName;
  const [lon, lat] = centroid(f).geometry.coordinates;
  return {
    updateOne: {
      filter: { state: 'Assam', name },
      update: {
        $set: {
          name,
          state: 'Assam',
          level: 'district',
          areaKm2: Math.round((area(f) / 1e6) * 10) / 10,
          centroid: { lon: +lon.toFixed(4), lat: +lat.toFixed(4) },
          sourceId: f.properties.shapeID,
          geometry: f.geometry,
        },
      },
      upsert: true,
    },
  };
});

const result = await Region.bulkWrite(ops);
console.log(`Upserted ${result.upsertedCount}, updated ${result.modifiedCount}`);
console.log('Regions in DB:', await Region.countDocuments({ state: 'Assam' }));

await mongoose.disconnect();