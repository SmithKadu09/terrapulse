import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { area } from '@turf/area';
import { centroid } from '@turf/centroid';
import Region from '../models/Region.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.resolve(here, '../data/assam_districts.geojson');

export async function seedRegions() {
  const geojson = JSON.parse(fs.readFileSync(FILE, 'utf8'));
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
  const r = await Region.bulkWrite(ops);
  return {
    upserted: r.upsertedCount,
    modified: r.modifiedCount,
    total: await Region.countDocuments({ state: 'Assam' }),
  };
}

// seeds only when the database has no districts yet
export async function ensureRegions() {
  if ((await Region.countDocuments({ state: 'Assam' })) > 0) return null;
  return seedRegions();
}