(function () {
    function initOrderTrackingDetail(root) {
        if (!root || root.dataset.initialized === 'true') {
            return;
        }

        root.dataset.initialized = 'true';

        const currentRegion = window.pageInfo && window.pageInfo.cr ? String(window.pageInfo.cr).toUpperCase() : 'US';
        const apiBase = window.pageInfo && window.pageInfo.api ? window.pageInfo.api : '';
        const lang = document.documentElement.lang || 'en';
        const requestFailedText = root.dataset.requestFailedText || 'Request failed. Please try again later.';
        const backFallbackUrl = root.dataset.backFallbackUrl || '';
        const supportEmail = root.dataset.supportEmail || '';

        const loadingNode = root.querySelector('.js-otd-loading');
        const stepsNode = root.querySelector('.js-otd-steps');
        const emptyNode = root.querySelector('.js-otd-empty');
        const emptyTextNode = root.querySelector('.js-otd-empty-text');
        const backButton = root.querySelector('.js-otd-back');

        function getSupportEmail() {
            return supportEmail || '';
        }

        function applyTemplate(template) {
            return String(template || '').replace(/\[email\]/g, getSupportEmail());
        }

        function showEmpty() {
            loadingNode.hidden = true;
            stepsNode.hidden = true;
            emptyNode.hidden = false;
        }

        function renderSteps(list) {
            stepsNode.innerHTML = '';

            list.forEach(function (item, index) {
                const step = document.createElement('div');
                const classes = ['v5-order-tracking-detail__step'];

                if (index + 1 === list.length) {
                    classes.push('is-active');
                } else if (index + 1 < list.length) {
                    classes.push('is-finished');
                }

                step.className = classes.join(' ');
                step.innerHTML =
                    '<div class="v5-order-tracking-detail__step-container">' +
                    '<div class="v5-order-tracking-detail__step-tail"></div>' +
                    '<div class="v5-order-tracking-detail__step-icon"><i class="v5-order-tracking-detail__step-index">' + (index + 1) + '</i></div>' +
                    '<div class="v5-order-tracking-detail__step-content">' +
                    '<h3 class="v5-order-tracking-detail__step-title">' + String(item.title || '') + '</h3>' +
                    '<div class="v5-order-tracking-detail__step-time">' + String(item.tips || '') + '</div>' +
                    '<div class="v5-order-tracking-detail__step-description">' + String(item.content || '') + '</div>' +
                    '</div>' +
                    '</div>';
                stepsNode.appendChild(step);
            });

            loadingNode.hidden = true;
            emptyNode.hidden = true;
            stepsNode.hidden = false;
        }

        async function request(path, params) {
            const url = new URL(apiBase + path, window.location.origin);
            Object.keys(params).forEach(function (key) {
                url.searchParams.set(key, params[key]);
            });

            const response = await fetch(url.toString(), {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    cr: currentRegion,
                    lang: lang
                }
            });

            return response.json();
        }

        function getTrackingId() {
            const pathParts = window.location.pathname.split('/').filter(Boolean);
            return pathParts.length ? decodeURIComponent(pathParts[pathParts.length - 1]) : '';
        }

        async function init() {
            if (emptyTextNode) {
                emptyTextNode.innerHTML = applyTemplate(emptyTextNode.getAttribute('data-template'));
            }

            const id = getTrackingId();

            if (!id) {
                showEmpty();
                return;
            }

            try {
                const result = await request('/userapi/v1/orders/get-order-track', { number: id });
                const rawList = Array.isArray(result && result.data) ? result.data : [];

                if (!rawList.length) {
                    showEmpty();
                    return;
                }

                const steps = rawList.map(function (item) {
                    return {
                        tips: item.date,
                        title: item.status_desc,
                        content: item.details
                    };
                });

                renderSteps(steps);
            } catch (error) {
                loadingNode.textContent = error && error.message ? error.message : requestFailedText;
                showEmpty();
            }
        }

        backButton.addEventListener('click', function () {
            if (window.history.length > 1) {
                window.history.back();
                return;
            }

            if (backFallbackUrl) {
                window.location.href = backFallbackUrl;
            }
        });

        init();
    }

    function initAll() {
        document.querySelectorAll('.v5-order-tracking-detail').forEach(initOrderTrackingDetail);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();

