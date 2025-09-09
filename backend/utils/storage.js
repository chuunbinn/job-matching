// js/utils/storage.js - Enhanced localStorage utilities
class StorageManager {
    static set(key, value, expiryMinutes = null) {
        if (!key || typeof key !== 'string') {
            console.error('Invalid localStorage key');
            return false;
        }

        try {
            // Test storage availability
            const testKey = '__localStorage_test__';
            localStorage.setItem(testKey, 'test');
            localStorage.removeItem(testKey);
            
            const item = {
                value: value,
                timestamp: Date.now(),
                expiry: expiryMinutes ? Date.now() + (expiryMinutes * 60 * 1000) : null
            };
            
            const serialized = JSON.stringify(item);
            const size = new Blob([serialized]).size;
            
            if (size > 4.5 * 1024 * 1024) { // 4.5MB limit
                console.warn('Data approaching localStorage limit');
            }
            
            localStorage.setItem(key, serialized);
            return true;
        } catch (error) {
            console.error('Failed to set localStorage:', error);
            
            if (error.name === 'QuotaExceededError') {
                // FIXED: Check if Toast exists before using it
                if (typeof Toast !== 'undefined') {
                    Toast.show('Storage quota exceeded. Please clear some data.', 'error');
                } else {
                    console.error('Storage quota exceeded. Please clear some data.');
                }
                this.clearExpired();
            }
            
            return false;
        }
    }

    static get(key, defaultValue = null) {
        if (!key || typeof key !== 'string') {
            console.error('Invalid localStorage key');
            return defaultValue;
        }

        try {
            const item = localStorage.getItem(key);
            if (!item) return defaultValue;
            
            const parsed = JSON.parse(item);
            
            // Check if item has expired
            if (parsed.expiry && Date.now() > parsed.expiry) {
                localStorage.removeItem(key);
                return defaultValue;
            }
            
            return parsed.value;
        } catch (error) {
            console.error('Failed to get localStorage:', error);
            return defaultValue;
        }
    }

    static remove(key) {
        if (!key || typeof key !== 'string') {
            console.error('Invalid localStorage key');
            return false;
        }

        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            console.error('Failed to remove localStorage:', error);
            return false;
        }
    }

    static clearExpired() {
        const keys = Object.keys(localStorage);
        const now = Date.now();
        let cleared = 0;
        
        keys.forEach(key => {
            try {
                const item = JSON.parse(localStorage.getItem(key));
                if (item && item.expiry && now > item.expiry) {
                    localStorage.removeItem(key);
                    cleared++;
                }
            } catch {
                // Ignore parsing errors for non-managed items
            }
        });

        if (cleared > 0) {
            console.log(`Cleared ${cleared} expired localStorage items`);
        }
        
        return cleared;
    }

    static getSize() {
        let total = 0;
        try {
            for (let key in localStorage) {
                if (localStorage.hasOwnProperty(key)) {
                    total += localStorage[key].length + key.length;
                }
            }
        } catch (error) {
            console.error('Error calculating storage size:', error);
        }
        return total;
    }

    static getInfo() {
        const size = this.getSize();
        const maxSize = 5 * 1024 * 1024; // 5MB typical limit
        const usage = (size / maxSize * 100).toFixed(2);
        
        return {
            used: size,
            usedFormatted: this.formatBytes(size),
            maxSize: maxSize,
            maxSizeFormatted: this.formatBytes(maxSize),
            usagePercent: usage,
            itemCount: Object.keys(localStorage).length
        };
    }

    static formatBytes(bytes, decimals = 2) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }
}

window.StorageManager = StorageManager;