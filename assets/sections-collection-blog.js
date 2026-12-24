class BlogCardSwiper {
    constructor(el) {
        this.DOM = {
            el: el.el,
            swiperContainer: el.swiperContainer
        };
        this.init();
    }
    init() {
        let that = this
        this.swiper = new Swiper(this.DOM.swiperContainer, {
            slidesPerView: 'auto',
            spaceBetween: 0,
            centeredSlides: true,
            loop: true,
            followFinger: false,
            pagination: {
                el: `${this.DOM.el} .slideshow-pagination`,
                clickable: true,
                bulletClass: 'slideshow-pagination-item',
                bulletActiveClass: 'active pagination-active',
                clickableClass: 'slideshow-pagination-clickable',
                modifierClass: 'slideshow-pagination-',
                renderBullet: function (index, className) {
                    var slideIndex = index,
                        number = (index <= 8) ? '0' + (slideIndex + 1) : (slideIndex + 1);

                    var paginationItem = '<span class="slideshow-pagination-item">';
                    paginationItem = (index <= 8) ? paginationItem +
                        '<span class="pagination-separator"><span class="pagination-separator-loader"></span></span>' :
                        paginationItem;
                    paginationItem += '</span>';
                    return paginationItem;
                }
            },
            on: {
                resize: function () {
                    setTimeout(() => {
                        that.swiper.update()
                    }, 600);
                }
            }
        })
    }
}

document.addEventListener('DOMContentLoaded', function () {
    new BlogCardSwiper({
        swiperContainer: '.card-swiper-container',
        el: '.card-swiper'
    });
});