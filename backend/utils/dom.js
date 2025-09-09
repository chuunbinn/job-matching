// js/utils/dom.js - Core DOM manipulation utilities
class DOMUtils {
    static createElement(tag, attributes = {}, content = '') {
        if (!tag || typeof tag !== 'string') {
            console.error('Invalid tag provided to createElement');
            return document.createElement('div');
        }

        const element = document.createElement(tag);
        
        try {
            Object.keys(attributes).forEach(key => {
                if (key === 'className') {
                    element.className = attributes[key];
                } else if (key === 'dataset') {
                    Object.keys(attributes[key]).forEach(dataKey => {
                        element.dataset[dataKey] = attributes[key][dataKey];
                    });
                } else if (key === 'style') {
                    if (typeof attributes[key] === 'object') {
                        Object.assign(element.style, attributes[key]);
                    } else {
                        element.style.cssText = attributes[key];
                    }
                } else if (key === 'events') {
                    Object.keys(attributes[key]).forEach(eventType => {
                        const handler = attributes[key][eventType];
                        if (typeof handler === 'function') {
                            element.addEventListener(eventType, handler);
                        }
                    });
                } else if (key === 'trustHtml') {
                    return; // Skip this attribute
                } else if (typeof attributes[key] === 'boolean') {
                    if (attributes[key]) {
                        element.setAttribute(key, '');
                    }
                } else {
                    element.setAttribute(key, attributes[key]);
                }
            });
            
            if (content) {
                if (attributes.trustHtml === true) {
                    element.innerHTML = content;
                } else {
                    element.textContent = content;
                }
            }
        } catch (error) {
            console.error('Error setting element attributes:', error);
        }
        
        return element;
    }

    static find(selector, context = document) {
        try {
            return context.querySelector(selector);
        } catch (error) {
            console.error('Invalid selector:', selector, error);
            return null;
        }
    }

    static findAll(selector, context = document) {
        try {
            return Array.from(context.querySelectorAll(selector));
        } catch (error) {
            console.error('Invalid selector:', selector, error);
            return [];
        }
    }

    static show(element, display = 'block') {
        if (element) {
            element.style.display = display;
            element.setAttribute('aria-hidden', 'false');
        }
    }

    static hide(element) {
        if (element) {
            element.style.display = 'none';
            element.setAttribute('aria-hidden', 'true');
        }
    }

    static toggle(element, display = 'block') {
        if (!element) return;
        
        const computedDisplay = window.getComputedStyle(element).display;
        if (element.style.display === 'none' || computedDisplay === 'none') {
            this.show(element, display);
            return true;
        } else {
            this.hide(element);
            return false;
        }
    }

    static addClass(element, className) {
        if (element && className) {
            const classes = className.split(' ').filter(cls => cls.trim());
            element.classList.add(...classes);
        }
    }

    static removeClass(element, className) {
        if (element && className) {
            const classes = className.split(' ').filter(cls => cls.trim());
            element.classList.remove(...classes);
        }
    }

    static escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    static sanitizeHtml(html) {
        if (!html) return '';
        const div = document.createElement('div');
        div.textContent = html;
        return div.innerHTML;
    }
}

window.DOMUtils = DOMUtils;