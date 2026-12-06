import mongoose from 'mongoose';

const regionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    state: { type: String, required: true, default: 'Assam' },
    level: { type: String, enum: ['state', 'district'], default: 'district' },
    areaKm2: Number,
    centroid: { lon: Number, lat: Number },
    sourceId: String,
    geometry: {
      type: { type: String, enum: ['Polygon', 'MultiPolygon'], required: true },
      coordinates: { type: mongoose.Schema.Types.Mixed, required: true },
    },
  },
  { timestamps: true }
);

regionSchema.index({ state: 1, name: 1 }, { unique: true });

export default mongoose.model('Region', regionSchema);