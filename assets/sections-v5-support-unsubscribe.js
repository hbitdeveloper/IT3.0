
(function () {
    function initSupportUnsubscribe(section) {
        if (!section || section.dataset.initialized === 'true') {
            return;
        }

        section.dataset.initialized = 'true';

        var form = section.querySelector('.js-unsubscribe-form');
        var emailInput = section.querySelector('.js-unsubscribe-email');
        var submitButton = section.querySelector('.js-unsubscribe-submit');
        var errorNode = section.querySelector('.js-unsubscribe-error');
        var initialPanel = section.querySelector('.js-unsubscribe-initial');
        var successPanel = section.querySelector('.js-unsubscribe-success');
        var currentRegion = window.pageInfo && window.pageInfo.cr ? String(window.pageInfo.cr).toUpperCase() : 'US';
        var lang = window.pageInfo && window.pageInfo.lang ? window.pageInfo.lang : 'en';
        var apiBase = window.pageInfo && window.pageInfo.api ? window.pageInfo.api : '';
        var submitText = section.dataset.submitText || '';
        var loadingText = section.dataset.loadingText || '';
        var errorEmpty = section.dataset.errorEmailEmpty || '';
        var errorInvalid = section.dataset.errorEmailInvalid || '';
        var requestFailed = section.dataset.requestFailedText || '';
        var isSubmitting = false;

        function setButtonState(loading) {
            if (!submitButton) {
                return;
            }

            if (loading) {
                submitButton.setAttribute('disabled', 'disabled');
                submitButton.textContent = loadingText || submitText;
                return;
            }

            submitButton.removeAttribute('disabled');
            submitButton.textContent = submitText;
        }

        function showError(message) {
            if (!errorNode) {
                return;
            }

            if (!message) {
                errorNode.hidden = true;
                errorNode.textContent = '';
                return;
            }

            errorNode.hidden = false;
            errorNode.textContent = '*' + message;
        }

        function isValidEmail(value) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        }

        function showToastError(message) {
            if (window.pushErrorMessage) {
                window.pushErrorMessage(message);
            } else {
                window.alert(message);
            }
        }

        function resolveRegionUrl(link) {
            if (!link) {
                return '';
            }

            var regionUrl = link.getAttribute('data-link-' + currentRegion.toLowerCase());
            return regionUrl || link.getAttribute('data-link-default') || link.getAttribute('href') || '';
        }

        function applyRegionLinks() {
            section.querySelectorAll('.js-social-link').forEach(function (link) {
                var resolved = resolveRegionUrl(link);

                if (resolved) {
                    link.setAttribute('href', resolved);
                }
            });

            if (currentRegion === 'FR') {
                section.querySelectorAll('.js-hide-fr').forEach(function (node) {
                    node.hidden = true;
                });
            }
        }

        async function submitUnsubscribe(email) {
            var response = await fetch(apiBase + '/osconsumerapi/v1/notice/unsubscribe', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    cr: currentRegion,
                    lang: lang
                },
                body: JSON.stringify({
                    email: email,
                    cr: currentRegion
                })
            });

            return response.json();
        }

        async function handleSubmit(event) {
            if (event) {
                event.preventDefault();
            }

            if (isSubmitting) {
                return;
            }

            var email = emailInput.value ? emailInput.value.trim() : '';

            if (!email) {
                showError(errorEmpty);
                return;
            }

            if (!isValidEmail(email)) {
                showError(errorInvalid);
                return;
            }

            showError('');
            isSubmitting = true;
            setButtonState(true);

            try {
                var result = await submitUnsubscribe(email);

                if (!result || result.code !== 200) {
                    throw new Error(result && result.message ? result.message : requestFailed);
                }

                initialPanel.hidden = true;
                successPanel.hidden = false;
            } catch (error) {
                showToastError(error && error.message ? error.message : requestFailed);
            } finally {
                isSubmitting = false;
                setButtonState(false);
            }
        }

        form.addEventListener('submit', handleSubmit);
        submitButton.addEventListener('click', handleSubmit);
        emailInput.addEventListener('input', function () {
            showError('');
        });

        applyRegionLinks();
    }

    function initAll() {
        document.querySelectorAll('.v5-support-unsubscribe').forEach(initSupportUnsubscribe);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();
