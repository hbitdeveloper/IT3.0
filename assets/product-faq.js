if (!customElements.get('product-faq')) {
    customElements.define('product-faq', class ProductFaq extends HTMLElement {
            constructor() {
                super();
                this.selectors = {
                    faq_header: this.querySelectorAll('.produc-detail--faq li .faq-header'),
                    faq_num: this.querySelectorAll('.produc-detail--faq li').length,
                    more_btn: this.querySelector('.faq--more')
                };
                this.init();
            }

            slideUp(target, duration = 300) {
                if (!target) return;
                if (duration === 0) {
                    target.style.display = 'none';
                    target.style.removeProperty('height');
                    target.style.removeProperty('overflow');
                    target.style.removeProperty('transition-duration');
                    target.style.removeProperty('transition-property');
                    return;
                }
                target.style.height = `${target.offsetHeight}px`;
                target.offsetHeight;
                target.style.transitionProperty = 'height';
                target.style.transitionDuration = `${duration}ms`;
                target.style.overflow = 'hidden';
                target.style.height = '0';
                window.setTimeout(() => {
                    target.style.display = 'none';
                    target.style.removeProperty('height');
                    target.style.removeProperty('overflow');
                    target.style.removeProperty('transition-duration');
                    target.style.removeProperty('transition-property');
                }, duration);
            }

            slideDown(target, duration = 300) {
                if (!target) return;
                target.style.removeProperty('display');
                let display = window.getComputedStyle(target).display;
                if (display === 'none') display = 'block';
                target.style.display = display;

                if (duration === 0) {
                    target.style.removeProperty('height');
                    target.style.removeProperty('overflow');
                    target.style.removeProperty('transition-duration');
                    target.style.removeProperty('transition-property');
                    return;
                }

                const height = target.scrollHeight;
                target.style.overflow = 'hidden';
                target.style.height = '0';
                target.offsetHeight;
                target.style.transitionProperty = 'height';
                target.style.transitionDuration = `${duration}ms`;
                target.style.height = `${height}px`;
                window.setTimeout(() => {
                    target.style.removeProperty('height');
                    target.style.removeProperty('overflow');
                    target.style.removeProperty('transition-duration');
                    target.style.removeProperty('transition-property');
                }, duration);
            }

            slideToggle(target, duration = 300) {
                if (!target) return;
                if (window.getComputedStyle(target).display === 'none') {
                    this.slideDown(target, duration);
                } else {
                    this.slideUp(target, duration);
                }
            }

            init() {
                const allLis = this.querySelectorAll('.produc-detail--faq ul li');
                allLis.forEach(function (li, idx) {
                    if (idx > 2) li.style.display = 'none';
                });

                this.selectors.faq_header.forEach((header) => {
                    header.addEventListener('click', () => {
                        const next = header.nextElementSibling;
                        if (next && next.classList && next.classList.contains('faq-content')) {
                            this.slideToggle(next);
                        } else {
                            const li = header.closest ? header.closest('li') : null;
                            const content = li ? li.querySelector('.faq-content') : null;
                            this.slideToggle(content);
                        }
                        header.classList.toggle('active');
                    });
                });

                const moreBtn = this.selectors.more_btn;
                if (moreBtn) {
                    moreBtn.addEventListener('click', () => {
                        const isActive = moreBtn.classList.contains('active');
                        allLis.forEach(function (li, idx) {
                            if (idx > 2) li.style.display = isActive ? 'none' : '';
                        });
                        const strings = window.pageInfo && window.pageInfo.strings && window.pageInfo.strings.product;
                        const viewMore = (strings && strings.viewMore) || moreBtn.textContent;
                        const viewLess = (strings && strings.viewLess) || moreBtn.textContent;
                        moreBtn.querySelector('span').textContent = isActive ? viewMore : viewLess;
                        moreBtn.classList.toggle('active');
                    });
                }
            }
        }
    );
}
