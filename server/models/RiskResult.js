import mongoose from 'mongoose';

const riskResultSchema = new mongoose.Schema(
  {
    analysis: { type: mongoose.Schema.Types.ObjectId, ref: 'Analysis', required: true, unique: true },
    hazard: { type: String, enum: ['flood', 'drought'], default: 'flood' },
    modelVersion: String,

    // flood
    anomalyProbability: Number,
    susceptibilityProbability: Number,
    anomalyCategory: { type: String, enum: ['low', 'moderate', 'high', 'very_high'] },
    inTrainingPeriod: Boolean,

    // drought
    drought: {
      spi1: Number,
      spi3: Number,
      spi6: Number,
      spi3Class: String,
      ndvi: Number,
      vci: Number,
      vciClass: String,
      vciAvailable: Boolean,
      cdi: String,
    },

    indicators: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export default mongoose.model('RiskResult', riskResultSchema);