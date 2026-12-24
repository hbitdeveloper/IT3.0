if (!customElements.get('product-specs')) {
    customElements.define(
        'product-specs',
        class ProductSpecs extends HTMLElement {
            constructor() {
                super();
                this.selectors = {
                    accordion_header: this.querySelectorAll('.accordion-ul .accordion-header'),
                    swiper_dom: this.querySelector('.user-guide-swiper'),
                    swiper_num: this.querySelectorAll('.user-guide-swiper .swiper-slide').length,
                    specs_dom: this.querySelector('.accordion-content--with-child.specs'),
                    manual: this.querySelector('.manual-list'),
                };
                this.init();
                this.getSpecsInfo();
                this.getUserManual();
            }

            slideUp(target, duration = 300) {
                if (!target) return;
                if (duration === 0) {
                    target.style.display = 'none';
                    target.style.removeProperty('height');
                    target.style.removeProperty('padding-top');
                    target.style.removeProperty('padding-bottom');
                    target.style.removeProperty('margin-top');
                    target.style.removeProperty('margin-bottom');
                    target.style.removeProperty('overflow');
                    target.style.removeProperty('transition-duration');
                    target.style.removeProperty('transition-property');
                    return;
                }
                target.style.height = `${target.offsetHeight}px`;
                target.offsetHeight;
                target.style.transitionProperty = 'height, margin, padding';
                target.style.transitionDuration = `${duration}ms`;
                target.style.overflow = 'hidden';
                target.style.height = '0';
                target.style.paddingTop = '0';
                target.style.paddingBottom = '0';
                target.style.marginTop = '0';
                target.style.marginBottom = '0';

                window.setTimeout(() => {
                    target.style.display = 'none';
                    target.style.removeProperty('height');
                    target.style.removeProperty('padding-top');
                    target.style.removeProperty('padding-bottom');
                    target.style.removeProperty('margin-top');
                    target.style.removeProperty('margin-bottom');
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
                    target.style.removeProperty('padding-top');
                    target.style.removeProperty('padding-bottom');
                    target.style.removeProperty('margin-top');
                    target.style.removeProperty('margin-bottom');
                    return;
                }

                const height = target.scrollHeight;
                target.style.overflow = 'hidden';
                target.style.height = '0';
                target.style.paddingTop = '0';
                target.style.paddingBottom = '0';
                target.style.marginTop = '0';
                target.style.marginBottom = '0';
                target.offsetHeight;
                target.style.transitionProperty = 'height, margin, padding';
                target.style.transitionDuration = `${duration}ms`;
                target.style.height = `${height}px`;
                target.style.removeProperty('padding-top');
                target.style.removeProperty('padding-bottom');
                target.style.removeProperty('margin-top');
                target.style.removeProperty('margin-bottom');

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
                this.specVariant();
                this.addEventListener('click', (event) => {
                    const header = event.target && event.target.closest ? event.target.closest('.accordion-ul .accordion-header') : null;
                    if (!header || !this.contains(header)) return;
                    let next = header.nextElementSibling;
                    if (!next || !next.classList || !next.classList.contains('accordion-content')) {
                        const parent = header.parentElement;
                        if (parent) {
                            const children = Array.from(parent.children || []);
                            next = children.find((el) => el && el.classList && el.classList.contains('accordion-content')) || null;
                        } else {
                            next = null;
                        }
                    }
                    this.slideToggle(next);
                    const closeIcon = header.querySelector('.accordion-close');
                    closeIcon?.classList.toggle('active');
                });

                // video pics swiper
                if (this.selectors.swiper_num) {
                    let that = this;
                    this.swiper = new Swiper(this.selectors.swiper_dom, {
                        slidesPerView: 'auto',
                        spaceBetween: 0,
                        centeredSlides: true,
                        followFinger: false,
                        pagination: {
                            el: this.selectors.swiper_dom.querySelector('.slideshow-pagination'),
                            clickable: true,
                            bulletClass: 'slideshow-pagination-item',
                            bulletActiveClass: 'active pagination-active',
                            clickableClass: 'slideshow-pagination-clickable',
                            modifierClass: 'slideshow-pagination-',
                            renderBullet: function (index, className) {
                                var slideIndex = index,
                                    number = index <= 8 ? '0' + (slideIndex + 1) : slideIndex + 1;

                                var paginationItem = '<span class="slideshow-pagination-item">';
                                paginationItem =
                                    index <= 8
                                        ? paginationItem +
                                        '<span class="pagination-separator"><span class="pagination-separator-loader"></span></span>'
                                        : paginationItem;
                                paginationItem += '</span>';
                                return paginationItem;
                            },
                        },
                        on: {
                            resize: function () {
                                setTimeout(() => {
                                    that.swiper.update();
                                }, 600);
                            },
                            slideChange: function () {
                                var activeIndex = this.activeIndex;
                                const slides = Array.isArray(this.slides) ? this.slides : Array.from(this.slides || []);
                                slides.forEach((slide, index) => {
                                    if (index !== activeIndex) {
                                        var video = slide?.querySelector?.('jky-video');
                                        if (video && video.pause) {
                                            video.pause();
                                        }
                                    } else {
                                        var video = slide?.querySelector?.('jky-video');
                                        if (video && video.loadContent) {
                                            video.loadContent();
                                        }
                                    }
                                });
                            },
                        },
                    });
                }
            }

            specVariant(init = true) {
                // 加点包
                this.querySelectorAll('.accordion-header--variant:not(.active)').forEach((header) => {
                    const content = header.nextElementSibling && header.nextElementSibling.classList?.contains('accordion-content') ? header.nextElementSibling : null;
                    this.slideUp(content, 0);
                    header.querySelector('.accordion-close')?.classList.remove('active');
                });

                if (!init) {
                    this.querySelectorAll('.accordion-header--variant.active').forEach((header) => {
                        const content = header.nextElementSibling && header.nextElementSibling.classList?.contains('accordion-content') ? header.nextElementSibling : null;
                        this.slideDown(content, 0);
                        header.querySelector('.accordion-close')?.classList.add('active');
                    });
                }
            }

            creatSpecsItemDom(obj) {
                let html = '';
                for (let n in obj) {
                    if (typeof obj[n] === 'string') {
                        html += `
                        <div class="specs-item">
                            <span class="key">${n}${obj[n] ? ':' : ''}</span>
                            <span class="value">${this.replaceLineBreak(obj[n])}</span>
                        </div>
                    `;
                    } else {
                        html += this.creatSpecsItemDom(obj[n]);
                    }
                }
                return html;
            }

            replaceLineBreak(str) {
                if (str.includes('\n')) {
                    return str.replace(/\n/g, '<br>');
                }
                return str
            }

            creatSpecsDom(data = []) {
                let box = '';
                data.map(item => {
                    if (item.baseInfos) {
                        // 过滤特殊逻辑
                        Object.keys(item.baseInfos).forEach(key => {
                            if (['Price', 'In The Box', 'Solar Charging Time'].includes(key)) {
                                delete item.baseInfos[key]
                            }
                        })

                        let row = '';
                        for (let i in item.baseInfos) {
                            let col = '';
                            if (item.baseInfos[i]) {
                                let obj = item.baseInfos[i];
                                if (typeof obj === 'string') {
                                    col += `
                                            <div class="specs-item">
                                                <span class="key">${obj}</span>
                                            </div>
                                            `;
                                } else {
                                    col += this.creatSpecsItemDom(obj);
                                }
                            }
                            row += `
                                        <div class="specs-row">
                                            <div class="title">${i}</div>
                                            <div class="specs-wrap">
                                                ${col}
                                            </div>
                                        </div>
                                    `;
                        }
                        box += `
                                    <div class="accordion-ul">
                                        <div class="accordion-header">
                                            <h4 class="jky-text-lg font-bold">${item.title}</h4>
                                            <img class="accordion-close active"
                                            src="https://cdn.shopify.com/s/files/1/0550/0524/9633/files/icon_4.svg?v=1678936033"
                                            alt="accordion-icon" loading="lazy" width="28" height="28">
                                        </div>

                                        <div class="accordion-content">
                                            <div class="item-box-content">${row}</div>
                                        </div>
                                    </div>
                                `;
                    }
                });
                return box;
            }

            // 产品参数获取
            getSpecsInfo(skuId) {
                var sku_id = skuId;
                if (!skuId) {
                    sku_id = document.querySelector('product-form').querySelector('[name=id]').value;
                }

                fetch(
                    `${pageInfo.api}/osconsumerapi/app-product-comparison/consumer/detail?shopifyShopId=${pageInfo.shopId}&skuId=${sku_id}`
                )
                    .then((response) => response.json())
                    .then((res) => {
                        let data = res.data;
                        let dom = this.creatSpecsDom(data);
                        if (data && Array.isArray(data) && data.length) {
                            document.querySelector(".accordion--product-specs") && document.querySelector(".accordion--product-specs").classList.remove("hidden")
                            if (this.selectors.specs_dom) this.selectors.specs_dom.innerHTML = dom;
                            document.querySelector(".accordion--product-specs") && document.querySelector(".accordion--product-specs").classList.remove("hidden")
                        } else {
                            if (this.selectors.specs_dom) {
                                this.selectors.specs_dom.querySelectorAll('.accordion-ul').forEach((ul) => {
                                    ul.innerHTML = '';
                                });
                            }
                            document.querySelector(".accordion--product-specs") && document.querySelector(".accordion--product-specs").classList.add("hidden")
                        }
                    })
                    .catch((e) => {
                        console.error('Fetch error: getSpecsInfo', e);
                    });
            }

            // 说明书
            getUserManual(sku) {
                var sku_id = sku;
                if (!sku) {
                    sku_id = document.querySelector('product-form').querySelector('[name=id]').getAttribute('data-sku');
                }
                if (this.selectors.manual) {
                    this.selectors.manual
                        .querySelectorAll('dt:not(.not-manual), dd:not(.not-manual)')
                        .forEach((el) => el.remove());
                }

                // 如果shopify元字段有配置，则取shopify的，没有则取接口
                const _currentVariant =
                    window.product.productVariants[
                    document.querySelector('product-form').querySelector('[name=id]').getAttribute('value')
                    ];
                const batteryInfos = _currentVariant.batteryInfos || [];
                if (batteryInfos.length > 0) {
                    document.querySelector(".accordion--manual") && document.querySelector(".accordion--manual").classList.remove("hidden")
                    let dd = '';
                    batteryInfos.forEach((item) => {
                        dd += `
                                <dt class="sr-only">${item.title}</dt>
                                <dd>
                                    <p class="jky-text-sm font-500 flex items-center"><jds-icon name="pdf" class="icon-pdf"></jds-icon>${item.title}</p>
                                    <a href="${item.url}" class="z-button-fill-middle"><jds-icon name="download" class="icon-download"></jds-icon>&nbsp;<span>${window.pageInfo.strings.product.download}</span></a>
                                </dd>
                                `;
                    });
                    if (this.selectors.manual) this.selectors.manual.insertAdjacentHTML('afterbegin', dd);
                    return false;
                } else {
                    document.querySelector(".accordion--manual") && document.querySelector(".accordion--manual").classList.add("hidden")
                }

                // 判断是套装还是单品, 套装查询getPackagedInfo, 单品查询getGoodsInfo
                if (this.selectors.manual?.getAttribute('type') === 'sg_gather') {
                    fetch(
                        `${pageInfo.api}/osconsumerapi/v1/goods/packaged-info?shopify_shop_id=${pageInfo.shopId}&sku=${sku_id}`
                    )
                        .then((response) => response.json())
                        .then((res) => {
                            let dd = '';
                            res.data
                                .filter((item) => !!item.introduceBookUrlDesc)
                                .forEach((item) => {
                                    dd += `
                                    <dt class="sr-only">${item.title}</dt>
                                    <dd>
                                        <p class="jky-text-sm font-500 flex items-center"><jds-icon name="pdf" class="icon-pdf"></jds-icon>${item.title}</p>
                                        <a href="${item.introduceBookUrlDesc}" download class="z-button-fill-middle"><jds-icon name="download" class="icon-download"></jds-icon>&nbsp;<span>${window.pageInfo.strings.product.download}</span></a>
                                    </dd>
                                    `;
                                });

                            if (this.selectors.manual) this.selectors.manual.insertAdjacentHTML('afterbegin', dd);

                            if (document.querySelector(".accordion--manual")) {
                                document.querySelectorAll(".accordion--manual dl dd").length > 0 && document.querySelector(".accordion--manual").classList.remove("hidden")
                            }
                        });
                } else {
                    fetch(
                        `${pageInfo.api}/osconsumerapi/v1/goods/info?shopify_shop_id=${pageInfo.shopId}&sku=${sku_id}`
                    )
                        .then((response) => response.json())
                        .then((r) => {
                            if (r.data && r.data.introduceBookUrlDesc) {
                                const d_html = `
                                        <dt class="sr-only">${r.data.title}</dt>
                                        <dd>
                                        <p class="jky-text-sm font-500 flex items-center"><jds-icon name="pdf" class="icon-pdf"></jds-icon>${r.data.title}</p>
                                        <a href="${r.data.introduceBookUrlDesc}" class="z-button-fill-middle"><jds-icon name="download" class="icon-download"></jds-icon>&nbsp;<span>${window.pageInfo.strings.product.download}</span></a>
                                        </dd>
                                    `;
                                if (this.selectors.manual) this.selectors.manual.insertAdjacentHTML('afterbegin', d_html);
                                if (document.querySelector(".accordion--manual")) {
                                    document.querySelectorAll(".accordion--manual dl dd").length > 0 && document.querySelector(".accordion--manual").classList.remove("hidden")
                                }
                            }
                        });
                }
            }
        }
    );
}
