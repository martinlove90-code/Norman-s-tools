const NormansPWA = (() => {
    let deferredInstallPrompt = null;
    let refreshing = false;

    function isSupportedEnvironment() {
        if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
        const protocol = window.location && window.location.protocol;
        return (protocol === 'https:' || protocol === 'http:') && 'serviceWorker' in navigator;
    }

    function showUpdateBanner(waitingWorker) {
        if (!waitingWorker || typeof document === 'undefined' || !document.body) return;
        if (document.getElementById('pwaUpdateBanner')) return;

        const banner = document.createElement('div');
        banner.id = 'pwaUpdateBanner';
        banner.className = 'pwa-update-banner';
        banner.setAttribute('role', 'status');
        banner.setAttribute('aria-live', 'polite');

        const text = document.createElement('span');
        text.textContent = '✨ 發現新版本，可立即更新';

        const actions = document.createElement('div');
        actions.className = 'pwa-update-actions';

        const updateBtn = document.createElement('button');
        updateBtn.type = 'button';
        updateBtn.className = 'pwa-update-btn';
        updateBtn.textContent = '立即更新';
        updateBtn.addEventListener('click', () => {
            updateBtn.disabled = true;
            updateBtn.textContent = '更新中…';
            waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        });

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pwa-close-btn';
        closeBtn.setAttribute('aria-label', '關閉更新提示');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', () => banner.remove());

        actions.append(updateBtn, closeBtn);
        banner.append(text, actions);
        document.body.appendChild(banner);
    }

    function bindInstallButton() {
        if (typeof window === 'undefined' || typeof document === 'undefined') return;
        const installBtn = document.getElementById('installAppBtn');

        window.addEventListener('beforeinstallprompt', (event) => {
            event.preventDefault();
            deferredInstallPrompt = event;
            if (installBtn) {
                installBtn.hidden = false;
            }
        });

        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            if (installBtn) {
                installBtn.hidden = true;
            }
        });

        if (installBtn) {
            installBtn.addEventListener('click', async () => {
                if (!deferredInstallPrompt) return;
                deferredInstallPrompt.prompt();
                try {
                    await deferredInstallPrompt.userChoice;
                } catch {
                    // Ignore dismissed prompt errors.
                }
                deferredInstallPrompt = null;
                installBtn.hidden = true;
            });
        }
    }

    function registerServiceWorker() {
        if (!isSupportedEnvironment()) return;

        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (refreshing) return;
            refreshing = true;
            window.location.reload();
        });

        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js').then((registration) => {
                if (registration.waiting) {
                    showUpdateBanner(registration.waiting);
                }
                registration.addEventListener('updatefound', () => {
                    const installing = registration.installing;
                    if (!installing) return;
                    installing.addEventListener('statechange', () => {
                        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                            showUpdateBanner(registration.waiting || installing);
                        }
                    });
                });
            }).catch(() => {
                // Service worker registration failure should never block tool usage.
            });
        });
    }

    function init() {
        bindInstallButton();
        registerServiceWorker();
    }

    return { isSupportedEnvironment, showUpdateBanner, init };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = NormansPWA;
if (typeof document !== 'undefined') NormansPWA.init();
