const mongoose = require('mongoose');
const bcryptjs = require('bcryptjs');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [50, 'Name cannot exceed 50 characters']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [8, 'Password must be at least 8 characters'],
        select: false
    },
    role: {
        type: String,
        enum: ['worker', 'employer'],
        required: true
    },
    // Basic fields for both roles
    company: { type: String, trim: true },
    companyName: { type: String, trim: true },
    industry: { type: String, trim: true },
    phone: { type: String, trim: true },
    location: { type: String, trim: true },
    website: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: 1000 },
    description: { type: String, trim: true, maxlength: 2000 },
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: "Wallet" },
    
    // Worker-specific fields
    skills: [{ type: String, trim: true }],
    experience: { type: String, trim: true },
    education: { type: String, trim: true },
    
    // Employer-specific fields  
    companySize: { type: String, trim: true },
    founded: { type: String, trim: true },
    
    // Status fields
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
    
    // Timestamps
    lastLogin: { type: Date, default: Date.now },
    lastActivity: { type: Date, default: Date.now }
}, {
    timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    
    try {
        const saltRounds = 12;
        this.password = await bcryptjs.hash(this.password, saltRounds);
        next();
    } catch (error) {
        next(error);
    }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
    try {
        return await bcryptjs.compare(candidatePassword, this.password);
    } catch (error) {
        throw new Error('Password comparison failed');
    }
};

module.exports = mongoose.model('User', userSchema);