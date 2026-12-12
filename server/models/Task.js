import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  department: {
    type: String,
    enum: ['Engineering', 'Operations', 'Marketing', 'HR', 'General'],
    default: 'General'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'under-review', 'completed'],
    default: 'pending'
  },
  dueDate: { type: Date, required: true },
  userRemarks: { type: String, default: '' },
  completedAt: { type: Date, default: null },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

// 1. Employee "My Tasks" & Admin Employee Filter (Equality -> Equality -> Sort)
taskSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });

// 2. Overdue SLA Queries & $facet overdueCount (Equality -> Range)
taskSchema.index({ status: 1, dueDate: 1 });

// 3. Admin Department / Priority Filter + Recent Sort (Equality -> Equality -> Sort)
taskSchema.index({ department: 1, priority: 1, createdAt: -1 });

export default mongoose.model('Task', taskSchema);