
(function () {
    function initReturnsPolicy(root) {
        if (!root || root.dataset.initialized === 'true') {
            return;
        }

        root.dataset.initialized = 'true';

        const tabs = root.querySelectorAll('.js-returns-policy-tab');
        const returnAccordion = root.querySelector('.js-returns-policy-accordion');
        const replacementAccordion = root.querySelector('.js-replacement-policy-accordion');

        if (!tabs.length || !returnAccordion || !replacementAccordion) {
            return;
        }

        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                const activeType = tab.getAttribute('data-type') || 'refund';

                if (activeType === 'return') {
                    returnAccordion.classList.remove('hidden');
                    replacementAccordion.classList.add('hidden');
                    tabs[0].classList.add('is-active');
                    tabs[0].setAttribute('aria-selected', 'true');
                    tabs[1].classList.remove('is-active');
                    tabs[1].setAttribute('aria-selected', 'false');
                } else {
                    returnAccordion.classList.add('hidden');
                    replacementAccordion.classList.remove('hidden');
                    tabs[0].classList.remove('is-active');
                    tabs[0].setAttribute('aria-selected', 'false');
                    tabs[1].classList.add('is-active');
                    tabs[1].setAttribute('aria-selected', 'true');
                }
            });
        });
    }

    function initAll() {
        document.querySelectorAll('.v5-returns-policy').forEach(initReturnsPolicy);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();
