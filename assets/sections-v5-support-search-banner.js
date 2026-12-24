
(function () {
    function initSupportSearchBanner(root) {
        if (!root || root.dataset.initialized === 'true') {
            return;
        }

        root.dataset.initialized = 'true';

        const searchBaseUrl = root.getAttribute('data-default-search-base-url') || '';
        const input = root.querySelector('.js-support-banner-input');
        const buttons = root.querySelectorAll('.js-support-banner-search');

        if (buttons.length > 0) {
            buttons.forEach(button => {
                button.addEventListener('click', function () {
                    const keyword = input ? input.value || '' : '';
                    window.location.href = searchBaseUrl + '/search?q=' + encodeURIComponent(keyword) + '&options%5Bprefix%5D=last&type=support&page=1';
                });
            })
        }
    }

    function initAll() {
        document.querySelectorAll('.v5-support-index-banner').forEach(initSupportSearchBanner);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();
