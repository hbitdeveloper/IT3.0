let scrolling = false;

function getTabs() {
    return Array.from(document.querySelectorAll('.variants-details-tabs .J-tabs-point li'));
}

function getTabsPointEl() {
    return document.querySelector('.variants-details-tabs .J-tabs-point');
}

function setActiveTab(tabEl) {
    const tabs = getTabs();
    tabs.forEach((li) => li.classList.remove('active'));
    if (tabEl) tabEl.classList.add('active');

    const tabsPoint = getTabsPointEl();
    if (tabsPoint) {
        const index = tabs.indexOf(tabEl);
        const length = tabs.length || 1;
        const translate = index >= 0 ? `${(index * 100) / length}%` : '0%';
        tabsPoint.style.setProperty('--translate-filters-slider', translate);
    }
}

function scrollToAnchor(anchorId) {
    if (!anchorId) return;
    const safeId = String(anchorId).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const anchorEl = document.querySelector(`[anchor="${safeId}"]`);
    if (!anchorEl) return;
    const header = document.querySelector('jky-header,header-v5');
    const headerH = header ? header.offsetHeight : 0;
    const top = anchorEl.getBoundingClientRect().top + window.scrollY - headerH - 10;
    window.scrollTo(0, top);
}

function activateTabByElement(tabEl, options) {
    const opts = options || {};
    setActiveTab(tabEl);

    if (opts.fromScroll) return;

    const anchorId = tabEl ? tabEl.getAttribute('data-id') : '';
    scrolling = true;
    scrollToAnchor(anchorId);
    setTimeout(() => {
        scrolling = false;
    }, 400);
}

function activateTabByAnchorId(anchorId) {
    if (!anchorId) return;
    const tabs = getTabs();
    const tabEl = tabs.find((li) => li.getAttribute('data-id') === anchorId);
    if (!tabEl) return;
    activateTabByElement(tabEl, { fromScroll: true });
}

document.querySelectorAll('.variants-details-tabs .J-tabs-point li').forEach((li) => {
    li.addEventListener('click', (e) => {
        if (e.defaultPrevented) return;
        activateTabByElement(li, { fromScroll: false });
    });
});

const variantChangeEventListener = (e) => {
    if (e.detail && e.detail.variant) {
    const section_id = document.querySelector('.produc-detail--content')?.getAttribute('section-id');
    fetch(
        `${location.pathname}?variant=${e.detail.variant.id}&section_id=${section_id}`
    )
        .then((response) => response.text())
        .then((responseText) => {
        const html = new DOMParser().parseFromString(responseText, 'text/html');

        document
            .querySelectorAll('.produc-detail--content .product-detail__variant_block')
            .forEach((block, index) => {
            const variant_block = html.querySelectorAll('.produc-detail--content .product-detail__variant_block');

            variant_block[index] && (block.innerHTML = variant_block[index].innerHTML);
            if (variant_block[index]) {
                block.innerHTML = variant_block[index].innerHTML;
                if (!variant_block[index].innerHTML) {
                block.classList.add('product-detail__textpic_block_empty');
                } else {
                block.classList.remove('product-detail__textpic_block_empty');
                }
            }
            });

            document
            .querySelectorAll('.produc-detail--content .variant_toggle_block')
            .forEach((block, index) => {
            const variant_block = html.querySelectorAll('.produc-detail--content .variant_toggle_block');

            if (variant_block[index]) {
                block.classList = variant_block[index].classList;
                if (!variant_block[index].innerHTML) {
                block.classList.add('product-detail__textpic_block_empty');
                } else {
                block.classList.remove('product-detail__textpic_block_empty');
                }
            }
            });
        });
    }
};
document.addEventListener('variantChangeEvent', variantChangeEventListener);

function getActiveAnchor() {
    const el = document.querySelector('.variants-details-tabs li.active');
    return el ? el.getAttribute('data-id') : undefined;
}

function invertNavigation() {
    const that = this
    const nav = document.querySelector(".variants-details-tabs");

    function didChangeViewport() {
        const doc = document
        const elements = Array.from(
            doc.querySelectorAll("[anchor]")
        );
        const isMobile = window.innerWidth < 1024;

        const slide = elements.find((element) => {
            const MARGIN = isMobile ? 45.0 : 65.0;
            const {
                top,
                bottom
            } = element.getBoundingClientRect();
            return top < MARGIN && bottom > MARGIN;
        });
        if (slide && !scrolling) {
            const anchor = slide.getAttribute("anchor");
            if (!anchor) return;
            if (getActiveAnchor() !== anchor) {
                activateTabByAnchorId(anchor);
            }
        } else {return}
    }

    window.addEventListener("scroll", didChangeViewport, {
        passive: true
    });
    didChangeViewport();

    return function destroyInvertNavigation() {
        window.removeEventListener("scroll", didChangeViewport);
    };
}

invertNavigation()
