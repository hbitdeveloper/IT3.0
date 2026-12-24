
;(function () {
    function initContactUs(root) {
        if (!root || root.dataset.initialized === 'true') {
            return;
        }

        root.dataset.initialized = 'true';

        const modal = root.querySelector('[data-contact-chat-modal]');
        const iframe = root.querySelector('[data-contact-chat-iframe]');
        const items = root.querySelectorAll('jds-button');
        const utils = window.Jackery && window.Jackery.Utils;

        if (utils && utils.isiOS && utils.isiOS()) {
            document.documentElement.classList.add('ios-browser');
        }

        items.forEach(function (item) {
            item.addEventListener('click', function () {
                const contactType = item.getAttribute('data-contact-type');
                const aiChatHref = item.getAttribute('data-ai-chat-href');
                const emailHref = item.getAttribute('data-email-href');
                const phoneHref = item.getAttribute('data-phone-href');

                if (contactType === 'ai_chat' && aiChatHref && modal && iframe) {
                    if (iframe.getAttribute('src') !== aiChatHref) {
                        iframe.setAttribute('src', aiChatHref);
                    }
                    modal.classList.add('active');
                    iframe.classList.add('active');
                }

                if (contactType === 'email' && emailHref) {
                    window.location.href = 'mailto:' + emailHref;
                }

                if (contactType === 'phone' && phoneHref && utils && utils.isMobile && utils.isMobile()) {
                    window.location.href = 'tel:' + phoneHref;
                }
            });
        });

        if (modal && iframe) {
            modal.addEventListener('click', function (event) {
                event.stopPropagation();
                modal.classList.remove('active');
                iframe.classList.remove('active');
            });
        }
    }

    function initAll() {
        document.querySelectorAll('.v5-support-contact-us').forEach(initContactUs);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();
