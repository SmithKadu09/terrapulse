import mongoose from 'mongoose';

const riskResultSchema = new mongoose.Schema(
  {
    analysis: { type: mongoose.Schema.Types.ObjectId, ref: 'Analysis', required: true, unique: true },
    anomalyProbability: { type: Number, required: true },
    susceptibilityProbability: { type: Number, required: true },
    anomalyCategory: { type: String, enum: ['low', 'moderate', 'high', 'very_high'], required: true },
    inTrainingPeriod: { type: Boolean, required: true },
    modelVersion: { type: String, required: true },
    indicators: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export default mongoose.model('RiskResult', riskResultSchema);