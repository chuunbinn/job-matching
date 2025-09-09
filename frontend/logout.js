/**
 * Enhanced Logout Functionality
 * Handles user logout with proper cleanup and user feedback
 */

class LogoutManager {
    constructor() {
        this.isLoggingOut = false;
    }

    async logout(showConfirmation = true) {
        if (this.isLoggingOut) return;
        
        try {
            // Show confirmation dialog
            if (showConfirmation && !confirm('Are you sure you want to logout?')) {
                return;
            }

            this.isLoggingOut = true;

            // Show loading state
            this.showLogoutLoader();

            // Clear user data
            await this.clearUserData();

            // Show success message
            this.showLogoutSuccess();

            // Redirect after a short delay
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);

        } catch (error) {
            console.error('Logout error:', error);
            this.showLogoutError();
            this.isLoggingOut = false;
        }
    }

    async clearUserData() {
        try {
            // Clear localStorage items
            const itemsToRemove = [
                'currentUser',
                'userToken',
                'userSession',
                'tempData',
                'searchHistory',
                'lastActivity'
            ];

            itemsToRemove.forEach(item => {
                localStorage.removeItem(item);
            });

            // Clear sessionStorage
            sessionStorage.clear();

            // Clear any cookies if needed
            this.clearCookies();

            // Simulate server logout call (if needed)
            await this.notifyServerLogout();

        } catch (error) {
            console.error('Error clearing user data:', error);
            throw error;
        }
    }

    clearCookies() {
        // Clear specific cookies
        const cookiesToClear = ['sessionId', 'userPrefs', 'authToken'];
        
        cookiesToClear.forEach(cookieName => {
            document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
        });
    }

    async notifyServerLogout() {
        // If you have server-side session management
        try {
            const token = localStorage.getItem('userToken');
            if (token) {
                await fetch('/api/auth/logout', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });
            }
        } catch (error) {
            // Silently fail - logout should proceed even if server call fails
            console.log('Server logout notification failed:', error);
        }
    }

    showLogoutLoader() {
        const loader = document.createElement('div');
        loader.id = 'logoutLoader';
        loader.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
                        background: rgba(0,0,0,0.5); display: flex; align-items: center; 
                        justify-content: center; z-index: 10000;">
                <div style="background: white; padding: 30px; border-radius: 10px; text-align: center;">
                    <div style="width: 40px; height: 40px; border: 4px solid #f3f3f3; 
                                border-top: 4px solid #4361ee; border-radius: 50%; 
                                animation: spin 1s linear infinite; margin: 0 auto 20px;"></div>
                    <p style="margin: 0; font-family: Arial, sans-serif; color: #333;">
                        Logging out...
                    </p>
                </div>
            </div>
            <style>
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            </style>
        `;
        document.body.appendChild(loader);
    }

    showLogoutSuccess() {
        const loader = document.getElementById('logoutLoader');
        if (loader) {
            loader.innerHTML = `
                <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
                            background: rgba(0,0,0,0.5); display: flex; align-items: center; 
                            justify-content: center; z-index: 10000;">
                    <div style="background: white; padding: 30px; border-radius: 10px; text-align: center;">
                        <div style="color: #28a745; font-size: 48px; margin-bottom: 20px;">✓</div>
                        <p style="margin: 0; font-family: Arial, sans-serif; color: #333;">
                            Logged out successfully!
                        </p>
                    </div>
                </div>
            `;
        }
    }

    showLogoutError() {
        alert('An error occurred during logout. You will be redirected to the login page.');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);
    }

    // Quick logout without confirmation (for timeout scenarios)
    async quickLogout() {
        await this.logout(false);
    }
}

// Create global instance
const logoutManager = new LogoutManager();

// Main logout function for backward compatibility
function logout() {
    logoutManager.logout();
}

// Enhanced navigation setup function
function setupNavigation(isEmployer) {
    const nav = document.getElementById('mainNav');
    if (!nav) return;
    
    const currentPath = window.location.pathname.split('/').pop();
    
    if (isEmployer) {
        nav.innerHTML = `
            <a href="employer_profile.html" ${currentPath === 'employer_profile.html' ? 'class="active"' : ''}>
                <span>🏢</span> Company Profile
            </a>
            <a href="jobPosting.html" ${currentPath === 'jobPosting.html' ? 'class="active"' : ''}>
                <span>📝</span> Post Jobs
            </a>
            <a href="manage.html" ${currentPath === 'manage.html' ? 'class="active"' : ''}>
                <span>📊</span> Applications
            </a>
            <button id="logoutBtn" style="background: #dc3545; color: white; border: none; 
                                          padding: 8px 16px; border-radius: 4px; cursor: pointer;">
                <span>🚪</span> Logout
            </button>
        `;
    } else {
        nav.innerHTML = `
            <a href="worker_profile.html" ${currentPath === 'worker_profile.html' ? 'class="active"' : ''}>
                <span>👤</span> About Me
            </a>
            <a href="jobSearch.html" ${currentPath === 'jobSearch.html' ? 'class="active"' : ''}>
                <span>🔍</span> Job Search
            </a>
            <a href="workerVerification.html" ${currentPath === 'workerVerification.html' ? 'class="active"' : ''}>
                <span>✅</span> Verification
            </a>
            <button id="logoutBtn" style="background: #dc3545; color: white; border: none; 
                                          padding: 8px 16px; border-radius: 4px; cursor: pointer;">
                <span>🚪</span> Logout
            </button>
        `;
    }
    
    // Add logout event listener
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
}

// Auto-logout on inactivity (optional feature)
class InactivityLogout {
    constructor(timeoutMinutes = 30) {
        this.timeout = timeoutMinutes * 60 * 1000;
        this.warningTime = 5 * 60 * 1000; // 5 minutes warning
        this.timer = null;
        this.warningTimer = null;
        this.init();
    }

    init() {
        this.resetTimer();
        
        // Listen for user activity
        const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
        events.forEach(event => {
            document.addEventListener(event, () => this.resetTimer());
        });
    }

    resetTimer() {
        this.clearTimers();
        
        // Set warning timer
        this.warningTimer = setTimeout(() => {
            this.showInactivityWarning();
        }, this.timeout - this.warningTime);
        
        // Set logout timer
        this.timer = setTimeout(() => {
            logoutManager.quickLogout();
        }, this.timeout);
    }

    clearTimers() {
        if (this.timer) clearTimeout(this.timer);
        if (this.warningTimer) clearTimeout(this.warningTimer);
    }

    showInactivityWarning() {
        const userWantsToContinue = confirm(
            'You will be logged out due to inactivity in 5 minutes. ' +
            'Click OK to continue your session.'
        );
        
        if (userWantsToContinue) {
            this.resetTimer();
        }
    }
}

// Initialize inactivity logout (uncomment if needed)
// const inactivityLogout = new InactivityLogout(30); // 30 minutes

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { logout, setupNavigation, LogoutManager };
}