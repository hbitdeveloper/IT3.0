(function(){
    document.addEventListener('DOMContentLoaded', () => {
        if (Jackery.Utils.isMobile()) {
            document.querySelectorAll('.benefits-collection-coupons-display .swiper').forEach(swiper => {
                new Swiper(swiper, {
                    slidesPerView: 'auto',
                    pagination: {el: '.swiper-pagination', clickable: true}
                });
            });
        }
    });
})();