document.addEventListener('DOMContentLoaded', function() {
    const $blocks = document.querySelectorAll(".jky-v5 .image-text-three-column");
    if ($blocks.length === 0 || Jackery.Utils.isLessThan1024Screen()) return;

    $blocks.forEach(block => {
        const items = block.querySelectorAll(".v-column-layout-container .tile > .v-block-container");
        items.forEach(item => {
            const $this = item;
            const containerHeight = $this.offsetHeight;
            const imgHeight = $this.querySelector('.v-blocks-image')?.offsetHeight || 0;
            const textHeight = $this.querySelector('.blocks-heading-content')?.offsetHeight || 0;
            if (containerHeight < imgHeight + textHeight) {
                const floatHeight = textHeight - (containerHeight - imgHeight) + 2;

                $this.addEventListener('mouseenter', function() { $this.style.top = -floatHeight + 'px'});
                $this.addEventListener('mouseleave', function() { $this.style.top = '0'});
            }
        })
    });
});

if (!window.__jkyImageTextThreeColumnVerifyTrackingBound) {
    window.__jkyImageTextThreeColumnVerifyTrackingBound = true;

    document.addEventListener('click', function(event) {
        const button = event.target.closest?.('jds-button, a[href]');
        const card = button?.closest('.v-column-layout-container > :is(.tile, .swiper-wrapper) > .v-block-container');
        if (!card?.closest('.image-text-three-column')) return;

        const label = button.textContent.trim() || button.getAttribute('label') || button.getAttribute('aria-label') || '';
        const buttonName = label.replace(/[>›»→]\s*$/, '').trim();
        if (!buttonName || (!card.closest('.benefits-collection-special-group') && !/^verify(?:[^\p{L}\p{N}]|$)/iu.test(buttonName))) return;

        const headings = Array.from(card.querySelectorAll('.blocks-content-heading [role="heading"]'));
        const heading = headings.find(item => item.getClientRects().length && item.textContent.trim())
            || headings.find(item => item.textContent.trim());
        const bannerName = heading?.innerText.replace(/\s+/g, ' ').trim();
        if (!bannerName) return;

        gaPushDataLayer('global_component_click', {
            module: 'audience_verify_card',
            button_name: buttonName,
            banner_name: bannerName
        });
    }, true);
}
