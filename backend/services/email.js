// js/services/email.js - Simplified email service
class EmailService {
    constructor() {
        this.emailQueue = [];
        this.isProcessing = false;
        this.baseUrl = window.location.origin;
    }

    async sendWelcomeEmail(user) {
        const roleMessage = user.role === 'employer' ? 
            'find talented workers for your company' : 
            'find your dream job';
        
        const nextSteps = user.role === 'employer' ? 
            'Complete your company profile, post your first job, and start receiving applications' :
            'Complete your professional profile, upload your resume, and start applying to jobs';

        return await this.send({
            to: user.email,
            subject: 'Welcome to JOB-MATCHING!',
            template: 'welcome',
            data: {
                name: user.name || user.companyName || 'User',
                roleMessage,
                nextSteps
            }
        });
    }

    async sendApplicationReceived(application, job, employer) {
        return await this.send({
            to: application.applicantEmail,
            subject: `Application Received - ${job.title}`,
            template: 'application-received',
            data: {
                applicantName: application.applicantName,
                jobTitle: job.title,
                companyName: employer.name || employer.company || employer.companyName,
                appliedDate: new Date(application.appliedDate || application.createdAt).toLocaleDateString(),
                applicationId: application.id,
                applicationUrl: `${this.baseUrl}/worker_profile.html#applications`
            }
        });
    }

    async sendApplicationStatusUpdate(application, newStatus, additionalData = {}) {
        let statusMessage = '';
        let statusColor = '#f0f9ff';

        switch (newStatus) {
            case 'hired':
                statusColor = '#e8f5e8';
                statusMessage = 'Congratulations! Your application has been accepted.';
                break;
            case 'rejected':
                statusColor = '#ffeaa7';
                statusMessage = 'Unfortunately, your application was not selected.';
                break;
            case 'interview':
                statusColor = '#e8f5e8';
                statusMessage = 'Great news! You have been selected for an interview.';
                break;
            default:
                statusMessage = 'Your application status has been updated.';
        }

        return await this.send({
            to: application.applicantEmail,
            subject: `Application Update - ${application.jobTitle}`,
            template: 'status-update',
            data: {
                applicantName: application.applicantName,
                jobTitle: application.jobTitle,
                companyName: application.companyName || 'Company',
                status: newStatus.charAt(0).toUpperCase() + newStatus.slice(1),
                statusMessage,
                statusColor,
                applicationUrl: `${this.baseUrl}/worker_profile.html#applications`,
                ...additionalData
            }
        });
    }

    async sendPaymentNotification(payment, recipient, action = 'processed') {
        return await this.send({
            to: recipient.email,
            subject: `Payment ${action.charAt(0).toUpperCase() + action.slice(1)} - RM ${payment.amount.toFixed(2)}`,
            template: 'payment-notification',
            data: {
                recipientName: recipient.name || recipient.companyName || 'User',
                amount: payment.amount.toFixed(2),
                action,
                paymentType: this.formatPaymentType(payment.type),
                paymentDate: new Date(payment.createdAt).toLocaleDateString(),
                transactionId: payment.id,
                jobTitle: payment.jobTitle || '',
                paymentUrl: `${this.baseUrl}/payment.html#history`
            }
        });
    }

    async sendJobPosted(job, employer) {
        return await this.send({
            to: employer.email,
            subject: `Job Successfully Posted - ${job.title}`,
            template: 'job-posted',
            data: {
                employerName: employer.name || employer.company || employer.companyName,
                jobTitle: job.title,
                category: job.category,
                jobType: job.type,
                location: job.location,
                postedDate: new Date(job.createdAt).toLocaleDateString(),
                jobId: job.id,
                jobUrl: `${this.baseUrl}/jobSearch.html?id=${job.id}`,
                manageUrl: `${this.baseUrl}/manage.html`
            }
        });
    }

    async sendPasswordReset(user, tempPassword) {
        return await this.send({
            to: user.email,
            subject: 'Password Reset - JOB-MATCHING',
            template: 'password-reset',
            data: {
                name: user.name || user.companyName || 'User',
                tempPassword,
                loginUrl: `${this.baseUrl}/login.html`
            }
        });
    }

    async sendMessageNotification(message, recipient, sender) {
        const messagePreview = message.content && message.content.length > 100 ? 
            message.content.substring(0, 100) + '...' : 
            message.content || 'New message received';

        return await this.send({
            to: recipient.email,
            subject: `New Message from ${sender.name || sender.companyName || 'User'}`,
            template: 'message-notification',
            data: {
                recipientName: recipient.name || recipient.companyName || 'User',
                senderName: sender.name || sender.companyName || 'User',
                subject: message.subject || 'New Message',
                messagePreview,
                receivedDate: new Date(message.createdAt).toLocaleString(),
                jobTitle: message.jobTitle || '',
                messageUrl: `${this.baseUrl}/Message.html`
            }
        });
    }

    async send({ to, subject, template, data }) {
        try {
            if (!this.validateEmail(to)) {
                throw new Error('Invalid email address');
            }

            const email = {
                id: `email_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                to,
                subject,
                template,
                data,
                sentAt: new Date().toISOString(),
                status: 'queued'
            };

            // Add to queue
            this.emailQueue.push(email);
            
            // Process queue if not already processing
            if (!this.isProcessing) {
                setTimeout(() => this.processQueue(), 100);
            }

            return { success: true, emailId: email.id };
        } catch (error) {
            console.error('Failed to send email:', error);
            return { success: false, error: error.message };
        }
    }

    async processQueue() {
        if (this.isProcessing || this.emailQueue.length === 0) return;
        
        this.isProcessing = true;
        
        while (this.emailQueue.length > 0) {
            const email = this.emailQueue.shift();
            try {
                // Simulate email sending (replace with actual email service)
                await this.simulateEmailSend(email);
                email.status = 'sent';
                console.log(`Email sent to ${email.to}: ${email.subject}`);
            } catch (error) {
                email.status = 'failed';
                console.error(`Failed to send email to ${email.to}:`, error);
            }
        }
        
        this.isProcessing = false;
    }

    async simulateEmailSend(email) {
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000 + 500));
        
        // Log email details for development
        console.log('📧 Email Details:', {
            to: email.to,
            subject: email.subject,
            template: email.template,
            data: email.data
        });
        
        // In production, this would call your actual email service (SendGrid, Mailgun, etc.)
        return Promise.resolve();
    }

    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    formatPaymentType(type) {
        const types = {
            'job-completion': 'Job Completion',
            'milestone': 'Milestone Payment',
            'bonus': 'Bonus Payment',
            'job-posting': 'Job Posting Fee'
        };
        return types[type] || type;
    }
}

window.EmailService = EmailService