// js/utils/events.js - Event handling utilities
class EventManager {
    static addEventListeners(element, events) {
        if (!element || !events) return;
        
        Object.keys(events).forEach(event => {
            try {
                if (typeof events[event] === 'function') {
                    element.addEventListener(event, events[event]);
                } else if (Array.isArray(events[event])) {
                    events[event].forEach(listener => {
                        if (typeof listener === 'function') {
                            element.addEventListener(event, listener);
                        }
                    });
                }
            } catch (error) {
                console.error(`Error adding event listener for ${event}:`, error);
            }
        });
    }

    static removeEventListeners(element, events) {
        if (!element || !events) return;
        
        Object.keys(events).forEach(event => {
            try {
                if (typeof events[event] === 'function') {
                    element.removeEventListener(event, events[event]);
                } else if (Array.isArray(events[event])) {
                    events[event].forEach(listener => {
                        if (typeof listener === 'function') {
                            element.removeEventListener(event, listener);
                        }
                    });
                }
            } catch (error) {
                console.error(`Error removing event listener for ${event}:`, error);
            }
        });
    }

    static delegate(container, selector, event, handler) {
        if (!container || !selector || !event || typeof handler !== 'function') {
            console.error('Invalid parameters for delegateEvent');
            return;
        }

        const delegatedHandler = function(e) {
            let target = e.target;
            while (target && target !== container) {
                if (target.matches && target.matches(selector)) {
                    handler.call(target, e);
                    return;
                }
                target = target.parentElement;
            }
        };

        container.addEventListener(event, delegatedHandler);
        return delegatedHandler;
    }

    static debounce(func, wait, immediate = false) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                timeout = null;
                if (!immediate) func(...args);
            };
            const callNow = immediate && !timeout;
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
            if (callNow) func(...args);
        };
    }

    static throttle(func, wait) {
        let inThrottle;
        return function executedFunction(...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, wait);
            }
        };
    }
}

window.EventManager = EventManager;