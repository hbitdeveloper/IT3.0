if (!customElements.get('jky-chargeway')) {
    customElements.define('jky-chargeway', class JkyChargeway extends HTMLElement {
        constructor() {
            super();
            this.isMB = window.matchMedia('(max-width: 1024px)').matches;
            this.swiper_tab = this.isMB
                ? new Swiper('.chargeway-container--mb .swiper-charge-tab', {
                    slidesPerView: 'auto',
                    spaceBetween: 12,
                })
                : null;

            let that = this;
            this.swiper = this.isMB
                ? new Swiper('.chargeway-container--mb .swiper-charge-bg', {
                    effect: 'fade',
                    thumbs: {
                        swiper: this.swiper_tab,
                    },
                    on: {
                        slideChange: function () {
                            that.swiper_tab.slideTo(this.activeIndex);
                            const slides = document.querySelectorAll('.swiper-charge-tab .swiper-slide');
                            slides.forEach(el => el.classList.remove('active'));
                            if (slides[this.activeIndex]) {
                                slides[this.activeIndex].classList.add('active');
                            }

                            const items = that.querySelectorAll('.chargeway-container--mb .charge-right .charge-item');
                            items.forEach(el => el.classList.remove('active'));
                            if (items[this.activeIndex]) {
                                items[this.activeIndex].classList.add('active');
                            }
                        }
                    }
                })
                : new Swiper('.chargeway-container--pc .swiper-charge-bg', {
                    effect: 'fade',
                });
            this.init();
        }
        init() {
            const that = this;
            const items = this.querySelectorAll('.charge-right .charge-item');
            items.forEach((item, index) => {
                item.addEventListener('click', function () {
                    that.swiper.slideTo(index);
                    that.querySelectorAll('.charge-item').forEach(el => {
                        el.classList.remove('active');
                    });
                    item.classList.add('active');
                })
            })
        }
    });
}