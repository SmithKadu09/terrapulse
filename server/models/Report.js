import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    region: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', required: true },
    fromYear: { type: Number, required: true },
    toYear: { type: Number, required: true },
    fileName: String,
    sizeBytes: Number,
  },
  { timestamps: true }
);

export default mongoose.model('Report', reportSchema);