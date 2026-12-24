document.addEventListener('DOMContentLoaded', function () {
    const blogV3Banners = document.querySelectorAll('.blog-v3-banner');
    if (blogV3Banners.length === 0) return;

    blogV3Banners.forEach((item) => {
        const itemId = item.getAttribute('id');
        const autoplay = item.getAttribute('data-autoplay') === 'true';
        const delay = Number(item.getAttribute('data-delay')) || 7;

        const swiper = new Swiper(`#${itemId} .swiper`, {
        slidesPerView: 'auto',
        spaceBetween: 0,
        centeredSlides: true,
        loop: true,
        speed: 600,
        followFinger: false,
        keyboard: true,
        autoplay: autoplay
            ? {
                delay: delay * 1000,
                disableOnInteraction: false,
                reverseDirection: false,
            }
            : false,
        navigation: {
            nextEl: `#${itemId} .swiper-button-next`,
            prevEl: `#${itemId} .swiper-button-prev`,
        },
        pagination: {
            el: `#${itemId} .slideshow-pagination`,
            clickable: true,
            bulletClass: 'slideshow-pagination-item',
            bulletActiveClass: 'active pagination-active',
            clickableClass: 'slideshow-pagination-clickable',
            modifierClass: 'slideshow-pagination-modifier',
            renderBullet(index) {
            const loaderHtml =
                index <= 14
                ? '<span class="pagination-separator"><span class="pagination-separator-loader"></span></span>'
                : '';
            return `<span class="slideshow-pagination-item">${loaderHtml}</span>`;
            },
        },
        on: {
            init: function () {
            this.el.classList.remove('swiper-unload');
            this.el.classList.add('swiper-loaded');
            },
            paginationUpdate: function (swiper, paginationEl) {
            window.Jackery.Utils.swiperAnimatePagination(paginationEl, autoplay, delay);
            },
        },
        });
    });

    // GA埋码
    document.querySelectorAll('.blog-v3-banner .swiper-slide').forEach((item) => {
        const dataJson = {
        module: 'BlogCarousel', // 固定为 BlogCarousel
        position: item.dataset.title, // 识别博客文章标题text
        };
        if (item.dataset.link) {
        // 完整跳转链接,未配置则为：null(非字符串)
        dataJson.link = location.origin + item.dataset.link;
        }
        item.querySelector('.swiper-img')?.addEventListener('click', function () {
        // 点击图片固定为ImageLink
        dataJson.button_name = 'ImageLink';
        gaPushDataLayer('blogs_collection_user_clicks', dataJson);
        });

        item.querySelector('.swiper-title')?.addEventListener('click', function () {
        // 点击文字固定为TitleLink
        dataJson.button_name = 'TitleLink';
        gaPushDataLayer('blogs_collection_user_clicks', dataJson);
        });
    });
});