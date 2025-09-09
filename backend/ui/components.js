// js/ui/components.js - UI components (Toast, Modal, Loading)
class Toast {
    static show(message, type = 'info', duration = 4000, position = 'top-right') {
        const existing = document.querySelector('.app-toast');
        if (existing) existing.remove();

        const positions = {
            'top-right': { top: '20px', right: '20px' },
            'top-left': { top: '20px', left: '20px' },
            'bottom-right': { bottom: '20px', right: '20px' },
            'bottom-left': { bottom: '20px', left: '20px' },
            'top-center': { top: '20px', left: '50%', transform: 'translateX(-50%)' },
            'bottom-center': { bottom: '20px', left: '50%', transform: 'translateX(-50%)' }
        };

        const pos = positions[position] || positions['top-right'];
        const colors = {
            success: '#28a745',
            error: '#dc3545',
            warning: '#f8961e',
            info: '#17a2b8'
        };

        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };

        const toast = DOMUtils.createElement('div', {
            className: 'app-toast',
            style: {
                position: 'fixed',
                zIndex: '10000',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '16px 20px',
                backgroundColor: colors[type] || colors.info,
                color: 'white',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                fontFamily: 'Inter, sans-serif',
                fontWeight: '500',
                maxWidth: '400px',
                wordWrap: 'break-word',
                transform: 'translateX(100%)',
                opacity: '0',
                transition: 'all 0.3s ease',
                pointerEvents: 'auto',
                ...pos
            }
        });

        const icon = DOMUtils.createElement('span', {
            style: {
                fontSize: '18px',
                fontWeight: 'bold',
                flexShrink: '0'
            }
        }, icons[type] || icons.info);

        const content = DOMUtils.createElement('span', {
            style: { flex: '1' }
        }, message);

        const closeBtn = DOMUtils.createElement('button', {
            style: {
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.8)',
                cursor: 'pointer',
                fontSize: '18px',
                fontWeight: 'bold',
                padding: '4px',
                borderRadius: '4px',
                transition: 'color 0.2s ease'
            },
            events: {
                click: () => this.remove(toast),
                mouseenter: (e) => e.target.style.color = 'white',
                mouseleave: (e) => e.target.style.color = 'rgba(255,255,255,0.8)'
            }
        }, '×');

        toast.appendChild(icon);
        toast.appendChild(content);
        toast.appendChild(closeBtn);
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.transform = pos.transform || 'translateX(0)';
            toast.style.opacity = '1';
        }, 10);

        if (duration > 0) {
            setTimeout(() => this.remove(toast), duration);
        }

        return toast;
    }

    static remove(toast) {
        if (!toast || !toast.parentNode) return;
        
        toast.style.transform = 'translateX(100%)';
        toast.style.opacity = '0';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }
}

class Modal {
    static activeModals = [];

    static create(content, options = {}) {
        const defaultOptions = {
            closable: true,
            backdrop: true,
            className: '',
            width: 'auto',
            height: 'auto',
            maxWidth: '90vw',
            maxHeight: '90vh',
            showCloseButton: true
        };

        const opts = { ...defaultOptions, ...options };

        const backdrop = DOMUtils.createElement('div', {
            className: `modal-backdrop ${opts.className}`,
            style: {
                position: 'fixed',
                top: '0',
                left: '0',
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0,0,0,0.5)',
                zIndex: `${9999 + this.activeModals.length}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: '0',
                transition: 'opacity 0.3s ease',
                backdropFilter: 'blur(2px)'
            }
        });

        const modal = DOMUtils.createElement('div', {
            className: 'modal-content',
            style: {
                backgroundColor: 'white',
                borderRadius: '12px',
                boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                maxWidth: opts.maxWidth,
                maxHeight: opts.maxHeight,
                width: opts.width,
                height: opts.height,
                overflow: 'auto',
                transform: 'scale(0.9)',
                transition: 'transform 0.3s ease',
                outline: 'none',
                position: 'relative'
            }
        });

        if (opts.showCloseButton) {
            const closeBtn = DOMUtils.createElement('button', {
                className: 'modal-close-btn',
                style: {
                    position: 'absolute',
                    top: '15px',
                    right: '15px',
                    background: 'none',
                    border: 'none',
                    fontSize: '24px',
                    cursor: 'pointer',
                    zIndex: '1',
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'background-color 0.2s ease'
                },
                events: {
                    click: closeModal,
                    mouseenter: (e) => e.target.style.backgroundColor = '#f0f0f0',
                    mouseleave: (e) => e.target.style.backgroundColor = 'transparent'
                }
            }, '×');
            modal.appendChild(closeBtn);
        }

        if (typeof content === 'string') {
            const contentDiv = DOMUtils.createElement('div', { 
                style: { padding: '24px' }
            });
            contentDiv.innerHTML = content;
            modal.appendChild(contentDiv);
        } else if (content instanceof HTMLElement) {
            modal.appendChild(content);
        }

        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);
        document.body.style.overflow = 'hidden';
        this.activeModals.push(backdrop);

        setTimeout(() => {
            backdrop.style.opacity = '1';
            modal.style.transform = 'scale(1)';
        }, 10);

        function closeModal() {
            backdrop.style.opacity = '0';
            modal.style.transform = 'scale(0.9)';
            
            setTimeout(() => {
                if (backdrop.parentNode) {
                    backdrop.parentNode.removeChild(backdrop);
                }
                
                const index = Modal.activeModals.indexOf(backdrop);
                if (index > -1) {
                    Modal.activeModals.splice(index, 1);
                }
                
                if (Modal.activeModals.length === 0) {
                    document.body.style.overflow = '';
                }
            }, 300);
        }

        if (opts.closable) {
            if (opts.backdrop) {
                backdrop.addEventListener('click', (e) => {
                    if (e.target === backdrop) {
                        closeModal();
                    }
                });
            }

            const escHandler = (e) => {
                if (e.key === 'Escape') {
                    closeModal();
                    document.removeEventListener('keydown', escHandler);
                }
            };
            document.addEventListener('keydown', escHandler);
        }

        return { 
            element: backdrop, 
            modal, 
            close: closeModal
        };
    }
}

class LoadingState {
    static set(element, loading, options = {}) {
        if (!element) return;

        const defaultOptions = {
            text: 'Loading...',
            showProgress: false,
            progress: 0,
            disableElement: true
        };

        const opts = { ...defaultOptions, ...options };

        if (loading) {
            if (opts.disableElement) {
                element.disabled = true;
            }
            
            element.dataset.originalText = element.textContent;
            element.dataset.originalHtml = element.innerHTML;
            element.dataset.originalCursor = element.style.cursor;
            
            if (opts.disableElement) {
                element.style.cursor = 'not-allowed';
            }

            let progressHtml = '';
            if (opts.showProgress) {
                progressHtml = `
                    <div style="width: 100px; height: 4px; background: rgba(255,255,255,0.3); border-radius: 2px; margin-left: 8px;">
                        <div style="width: ${opts.progress}%; height: 100%; background: white; border-radius: 2px; transition: width 0.3s ease;"></div>
                    </div>
                `;
            }

            element.innerHTML = `
                <span style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                    <span class="loading-spinner" style="width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top: 2px solid currentColor; border-radius: 50%; animation: spin 1s linear infinite;"></span>
                    <span>${opts.text}</span>
                    ${progressHtml}
                </span>
            `;

            this.ensureSpinnerStyle();
        } else {
            if (opts.disableElement) {
                element.disabled = false;
            }
            element.style.cursor = element.dataset.originalCursor || '';
            element.innerHTML = element.dataset.originalHtml || element.dataset.originalText || 'Submit';
        }
    }

    static ensureSpinnerStyle() {
        if (!document.querySelector('#loading-spinner-style')) {
            const style = document.createElement('style');
            style.id = 'loading-spinner-style';
            style.textContent = `
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(style);
        }
    }
}

window.Toast = Toast;
window.Modal = Modal;
window.LoadingState = LoadingState;