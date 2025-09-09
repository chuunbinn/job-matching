const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Job title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Job description is required'],
    minlength: [100, 'Description must be at least 100 characters']
  },
  requirements: {
    type: String,
    default: ''
  },
  company: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true
  },
  employerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  employerEmail: {
    type: String,
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: [
      'Technology', 'Marketing', 'Finance', 'Healthcare', 'Education',
      'Design', 'Sales', 'Operations', 'Human Resources', 'Customer Service',
      'Manufacturing', 'Construction', 'Transportation', 'Other'
    ]
  },
  type: {
    type: String,
    required: true,
    enum: ['Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship', 'Freelance', 'Remote']
  },
  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true
  },
  experienceLevel: {
    type: String,
    required: true,
    enum: ['Entry Level', 'Mid Level', 'Senior Level', 'Executive', 'Any']
  },
  salary: {
    type: String,
    default: 'Negotiable'
  },
  benefits: [{
    type: String,
    enum: [
      'Health Insurance', 'Dental Insurance', 'Paid Time Off', 'Retirement Plan',
      'Flexible Hours', 'Remote Work', 'Professional Development', 'Gym Membership'
    ]
  }],
  deadline: {
    type: Date
  },
  positions: {
    type: Number,
    default: 1,
    min: 1
  },
  instructions: {
    type: String,
    default: 'Apply through the platform'
  },
  status: {
    type: String,
    enum: ['Open', 'Closed', 'Filled'],
    default: 'Open'
  },
  applicationsCount: {
    type: Number,
    default: 0
  },
  viewsCount: {
    type: Number,
    default: 0
  },
  featured: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

jobSchema.index({ title: 'text', description: 'text', company: 'text' });
jobSchema.index({ category: 1, type: 1, experienceLevel: 1 });
jobSchema.index({ employerId: 1, status: 1 });
jobSchema.index({ location: 1 });
jobSchema.index({ createdAt: -1 });

jobSchema.virtual('postedAgo').get(function() {
  const now = new Date();
  const diff = now - this.createdAt;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
});

jobSchema.virtual('isUrgent').get(function() {
  if (!this.deadline) return false;
  const now = new Date();
  const daysUntilDeadline = Math.ceil((this.deadline - now) / (1000 * 60 * 60 * 24));
  return daysUntilDeadline <= 3 && daysUntilDeadline > 0;
});

module.exports = mongoose.model('Job', jobSchema);