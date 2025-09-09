const Application = require('../models/Application');
const Job = require('../models/Job'); 
const User = require('../models/User');
const { uploadToCloudinary } = require('../config/cloudinary');
const { validationResult } = require('express-validator');

const submitApplication = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { jobId, coverLetter, expectedSalary } = req.body;

    // Check if job exists and is open
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (job.status !== 'Open') {
      return res.status(400).json({
        success: false,
        message: 'Job is no longer accepting applications'
      });
    }

    // Check if user already applied
    const existingApplication = await Application.findOne({
      jobId,
      applicantId: req.user.id
    });

    if (existingApplication) {
      return res.status(400).json({
        success: false,
        message: 'You have already applied to this job'
      });
    }

    // Handle file uploads
    let resumeUrl = null;
    let portfolioUrl = null;

    if (req.files) {
      if (req.files.resume) {
        const resumeResult = await uploadToCloudinary(req.files.resume[0].buffer, 'resumes');
        resumeUrl = resumeResult.secure_url;
      }
      
      if (req.files.portfolio) {
        const portfolioResult = await uploadToCloudinary(req.files.portfolio[0].buffer, 'portfolios');
        portfolioUrl = portfolioResult.secure_url;
      }
    }

    const application = new Application({
      jobId,
      applicantId: req.user.id,
      employerId: job.employerId,
      coverLetter,
      expectedSalary,
      resumeUrl,
      portfolioUrl,
      statusHistory: [{
        status: 'pending',
        changedBy: req.user.id,
        notes: 'Application submitted'
      }]
    });

    await application.save();

    // Update job applications count
    await Job.findByIdAndUpdate(jobId, {
      $inc: { applicationsCount: 1 }
    });

    // Populate application data for response
    await application.populate([
      { path: 'jobId', select: 'title company' },
      { path: 'applicantId', select: 'name email' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      application
    });

  } catch (error) {
    console.error('Submit application error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit application'
    });
  }
};

const getMyApplications = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    let query = {};
    if (req.user.role === 'worker') {
      query.applicantId = req.user.id;
    } else {
      query.employerId = req.user.id;
    }

    if (status) {
      query.status = status;
    }

    const applications = await Application.find(query)
      .populate('jobId', 'title company location salary type')
      .populate('applicantId', 'name email profilePicture')
      .populate('employerId', 'name company')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Application.countDocuments(query);

    res.json({
      success: true,
      applications,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get applications error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch applications'
    });
  }
};

const getApplicationById = async (req, res) => {
  try {
    const { id } = req.params;

    const application = await Application.findById(id)
      .populate('jobId')
      .populate('applicantId', 'name email phone location profilePicture skills experience education')
      .populate('employerId', 'name company profilePicture');

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Check if user has access to this application
    const hasAccess = application.applicantId._id.toString() === req.user.id || 
                      application.employerId._id.toString() === req.user.id;

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      application
    });

  } catch (error) {
    console.error('Get application by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch application'
    });
  }
};

const updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes, rejectionReason, salary } = req.body;

    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Check if user is the employer
    if (application.employerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this application'
      });
    }

    application.status = status;
    if (rejectionReason) {
      application.rejectionReason = rejectionReason;
    }

    application.statusHistory.push({
      status,
      changedBy: req.user.id,
      notes: notes || `Status changed to ${status}`
    });

    await application.save();

    // Populate for response
    await application.populate('applicantId', 'name email');

    res.json({
      success: true,
      message: 'Application status updated successfully',
      application
    });

  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update application status'
    });
  }
};

const scheduleInterview = async (req, res) => {
  try {
    const { id } = req.params;
    const { interviewDate, interviewTime, interviewLocation, interviewNotes } = req.body;

    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    if (application.employerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to schedule interview for this application'
      });
    }

    application.status = 'interview';
    application.interviewDate = new Date(interviewDate);
    application.interviewTime = interviewTime;
    application.interviewLocation = interviewLocation;
    application.interviewNotes = interviewNotes;

    application.statusHistory.push({
      status: 'interview',
      changedBy: req.user.id,
      notes: `Interview scheduled for ${interviewDate} at ${interviewTime}`
    });

    await application.save();

    res.json({
      success: true,
      message: 'Interview scheduled successfully',
      application
    });

  } catch (error) {
    console.error('Schedule interview error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to schedule interview'
    });
  }
};

const withdrawApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    if (application.applicantId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to withdraw this application'
      });
    }

    if (application.status === 'withdrawn') {
      return res.status(400).json({
        success: false,
        message: 'Application already withdrawn'
      });
    }

    application.status = 'withdrawn';
    application.statusHistory.push({
      status: 'withdrawn',
      changedBy: req.user.id,
      notes: reason || 'Application withdrawn by applicant'
    });

    await application.save();

    res.json({
      success: true,
      message: 'Application withdrawn successfully'
    });

  } catch (error) {
    console.error('Withdraw application error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to withdraw application'
    });
  }
};

const getJobApplications = async (req, res) => {
  try {
    const { jobId } = req.params;
    const { status, sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    // Check if job belongs to employer
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (job.employerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view applications for this job'
      });
    }

    let query = { jobId };
    if (status) {
      query.status = status;
    }

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const applications = await Application.find(query)
      .populate('applicantId', 'name email phone profilePicture skills averageRating')
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Application.countDocuments(query);

    res.json({
      success: true,
      applications,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get job applications error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch job applications'
    });
  }
};

const rateApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment, skills, communication, timeliness } = req.body;

    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Check if user is involved in this application
    const isApplicant = application.applicantId.toString() === req.user.id;
    const isEmployer = application.employerId.toString() === req.user.id;

    if (!isApplicant && !isEmployer) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to rate this application'
      });
    }

    // Check if application is completed
    if (application.status !== 'hired') {
      return res.status(400).json({
        success: false,
        message: 'Can only rate completed applications'
      });
    }

    application.rating = {
      score: rating,
      comment,
      ratedBy: req.user.id,
      ratedAt: new Date()
    };

    await application.save();

    // Update user rating
    const targetUserId = isApplicant ? application.employerId : application.applicantId;
    const targetUser = await User.findById(targetUserId);
    
    if (targetUser) {
      targetUser.ratings.push({
        ratedBy: req.user.id,
        raterName: req.user.name,
        raterRole: req.user.role,
        rating,
        comment,
        applicationId: application._id
      });

      targetUser.calculateAverageRating();
      await targetUser.save();
    }

    res.json({
      success: true,
      message: 'Rating submitted successfully'
    });

  } catch (error) {
    console.error('Rate application error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit rating'
    });
  }
};

const getApplicationStats = async (req, res) => {
  try {
    let stats = {};

    if (req.user.role === 'worker') {
      // Worker stats
      stats = await Application.aggregate([
        { $match: { applicantId: req.user._id } },
        {
          $group: {
            _id: null,
            totalApplications: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
            interviews: { $sum: { $cond: [{ $eq: ['$status', 'interview'] }, 1, 0] } },
            hired: { $sum: { $cond: [{ $eq: ['$status', 'hired'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } }
          }
        }
      ]);
    } else {
      // Employer stats
      stats = await Application.aggregate([
        { $match: { employerId: req.user._id } },
        {
          $group: {
            _id: null,
            totalApplications: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
            interviews: { $sum: { $cond: [{ $eq: ['$status', 'interview'] }, 1, 0] } },
            hired: { $sum: { $cond: [{ $eq: ['$status', 'hired'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } }
          }
        }
      ]);
    }

    res.json({
      success: true,
      stats: stats[0] || {
        totalApplications: 0,
        pending: 0,
        interviews: 0,
        hired: 0,
        rejected: 0
      }
    });

  } catch (error) {
    console.error('Get application stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch application statistics'
    });
  }
};

module.exports = {
  submitApplication,
  getMyApplications,
  getApplicationById,
  updateApplicationStatus,
  scheduleInterview,
  withdrawApplication,
  getJobApplications,
  rateApplication,
  getApplicationStats
};