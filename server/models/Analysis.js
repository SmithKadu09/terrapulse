import mongoose from 'mongoose';

const analysisSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    region: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', required: true },
    hazard: { type: String, enum: ['flood'], default: 'flood' },
    year: { type: Number, required: true, min: 2000, max: 2023 },
    month: { type: Number, required: true, min: 6, max: 9 },
    status: { type: String, enum: ['queued', 'running', 'done', 'failed'], default: 'queued' },
    error: String,
  },
  { timestamps: true }
);

export default mongoose.model('Analysis', analysisSchema);