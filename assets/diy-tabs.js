document.addEventListener('DOMContentLoaded', function() {
    const tabs_is_mobile = window.innerWidth < 1024;
    const productTabsBox = document.querySelector(".product-tabs-box");
    const type_column = productTabsBox?.getAttribute("a_mode_type")  === "column";

    const getItems = () => document.querySelectorAll('.produc-detail--contetn_item');
    const getTabs = () => document.querySelectorAll('.subnav-list .navli');
    
    function initItemsHeight(index = 0) {
        getItems().forEach((el, i) => {
            el.style.height = i === index ? 'max-content' : '0px';
        });
    }

    function scrollToTopOfTabs(behavior = 'auto') {
        const firstItem = document.querySelector('.produc-detail--contetn_item');
        const tabsContainer = document.querySelector('.product-tabs-container');
        if (!firstItem || !tabsContainer) return;

        const scrollTop = firstItem.getBoundingClientRect().top + window.scrollY - tabsContainer.offsetHeight;
        window.scrollTo({ top: scrollTop, behavior });
    }

    if(!tabs_is_mobile) {
        !location.hash && initItemsHeight(0);

        function setTabsUnderline() {
            const tabs_under = document.querySelector('.subnav-list .slider-main');
            const active_tab = document.querySelector('.subnav-list .navli.active');
            if (!tabs_under || !active_tab) return;
            tabs_under.style.width = `${active_tab.offsetWidth}px`
            tabs_under.style.left = `${active_tab.offsetLeft}px`
        }
        setTabsUnderline()

        getTabs().forEach((tab, idx) => {
            tab.addEventListener('click', function () {
                getTabs().forEach(el => el.classList.remove('active'));
                tab.classList.add('active');
                setTabsUnderline();

                const index = idx;
                if(!type_column) {
                    initItemsHeight(index);
                    const container = document.querySelector('.produc-detail--content .inner--container');
                    container && container.style.setProperty('--translate-active', index);
                    scrollToTopOfTabs();
                } else {
                    const contents = document.querySelectorAll('.inner--container_column .produc-detail--contetn_item');
                    const _content = contents[index];
                    if (!_content) return;

                    const rect = _content.getBoundingClientRect();
                    const tabsContainer = document.querySelector('.product-tabs-container');
                    const needNavHeight = tabsContainer ? tabsContainer.offsetHeight : 0;

                    const scrollY = rect.top + window.scrollY - needNavHeight;

                    window.scrollTo({
                        top: scrollY,
                        behavior: 'smooth' // 对应 200ms
                    });
                }
                invertNavigation();

                const cate = this.getAttribute('data-cate');
                cate && history.pushState(null, null, `#${cate}`);
            })
        })

        function handleHash() {
            const hash = location.hash.replace("#", "");
            let target = ''
            if(!location.hash || hash.indexOf("product_tab_") === -1) {
                target = null
            } else {
                target = hash
            }

            if (target) {
                const el = document.querySelector(`.product-tabs-container .navli[data-cate="${target}"]`);
                el && el.click();
            }
        }
        setTimeout(() => handleHash(), 200)

        document.addEventListener('variantChangeEvent', (e) => {
            if(e.detail && e.detail.variant) {
                const value = e.detail.variant.option1;
                const nameEls = document.querySelectorAll('.product-detail-variants .product-tabs-container .product-name');
                nameEls.forEach((nameEl) => {
                    nameEl.textContent = value;
                })

                document.querySelectorAll('.product-detail-variants .product-tabs-container .subnav-list .navli').forEach(el => {
                    el.setAttribute('data-ga-params-content', value);
                });
            }
        });
    }

    if (!customElements.get('jky-tabs') && tabs_is_mobile) {
        customElements.define('jky-tabs', class JkyTabs extends HTMLElement {
            constructor() {
                super();
                this.selectors = {
                    container: this.querySelector(".jky-tabs-scroll-inner"),
                    next: this.querySelector(".next-action"),
                    next_btn: this.querySelector(".next-action"),
                    prev: this.querySelector(".prev-action"),
                    prev_btn: this.querySelector(".prev-action")
                }
                this.isProdctTab = !this.getAttribute('data-type')
                this.dragging = false
                this.curYPos = 0
                this.curXPos = 0
                this.isMobile = window.innerWidth < 1024;
                this.onmousedown_event = this.isMobile ? 'ontouchstart' : 'onmousedown'
                this.onmouseup_event = this.isMobile ? 'touchend' : 'onmouseup'
                this.onmousemove_event = this.isMobile ? 'touchmove' : 'mousemove'
                this.init()
                this.scrolling = false
            }

            init() {
                this.move()
                this.setTabsUnderline()

                let this_ = this

                // 商详页，左右切换模式时，初始更新高度
                if(this_.isProdctTab && !type_column) {
                    initItemsHeight(0);
                }

                this.querySelectorAll(".jky-tabs-item").forEach((item, index) => {
                    item.addEventListener("click", (e) => {
                        // 区分拖拽和点击操作
                        if(this.endtime - this.startime < 300 || !e.pointerType) {
                            this.querySelectorAll('.jky-tabs-item').forEach(el => {
                                el.classList.remove('curr_tab', 'active');
                            });
                            item.classList.add("active", "curr_tab")
                            this.setTabsUnderline()

                            if(index === this.querySelectorAll(".jky-tabs-item").length - 1) {
                                this.selectors.next.classList.add("unvisible")
                                this.selectors.prev.classList.remove("unvisible")
                            }

                            if(index === 0) {
                                this.selectors.prev.classList.add("unvisible")
                                this.selectors.next.classList.remove("unvisible")
                            }

                            if(this_.isProdctTab) {
                                this_.slideToVisiable(item)
                                invertNavigation()

                                if(!type_column) {
                                    const container = document.querySelector('.produc-detail--content .inner--container');
                                    container && container.style.setProperty('--translate-active', index);
                                    initItemsHeight(index);
                                    scrollToTopOfTabs();
                                } else {
                                    const contents = document.querySelectorAll(".inner--container_column .produc-detail--contetn_item");
                                    const _content = contents[index]
                                    if(!_content || this_.scrolling) return
                                    this_.scrolling = true
                                    const rect = _content.getBoundingClientRect()

                                    const tabsContainer = document.querySelector('.product-tabs-container');
                                    const needNavHeight = tabsContainer ? tabsContainer.offsetHeight : 0;
                                    const scrollY = rect.top + window.scrollY - needNavHeight + 50;
                                    window.scrollTo({
                                        top: scrollY,
                                        behavior: 'smooth'
                                    });
                                    setTimeout(() => { this_.scrolling = false }, 250);
                                }

                                const cate = item.getAttribute('data-cate');
                                cate && history.pushState(null, null, `#${cate}`);
                            }
                        }
                    })
                })

                this.selectors.next_btn.addEventListener("click", () => {
                    const active_tab = this.querySelector(".jky-tabs-item.curr_tab")
                    const next_tab = active_tab.nextElementSibling;
                    if(!next_tab || !next_tab.classList.contains("jky-tabs-item")) return;
                    const scrollEl = this.querySelector('.jky-tabs-scroll');
                    const dirConfig = this.isCloserToLeftOrRight(next_tab, scrollEl);
                    const isIn = this.isElementInsideParent(next_tab, scrollEl);

                    setTimeout(() => {
                        const index = Array.from(next_tab.parentElement.children).indexOf(next_tab);
                        if(index === this.querySelectorAll(".jky-tabs-item").length - 1) {
                            this.selectors.next.classList.add("unvisible")
                            this.selectors.prev.classList.remove("unvisible")
                        }

                        if(index === 0) {
                            this.selectors.prev.classList.add("unvisible")
                            this.selectors.next.classList.remove("unvisible")
                        }

                        this.querySelectorAll('.jky-tabs-item').forEach(el => {
                            el.classList.remove('curr_tab');
                        });
                        next_tab.classList.add("curr_tab")
                    }, 120);
                    if(isIn) return
                    this.querySelectorAll('.jky-tabs-scroll-inner').forEach(el => {
                        el.style.scrollBehavior = 'smooth';
                    });
                    setTimeout(() => {
                        this.querySelectorAll('.jky-tabs-scroll-inner').forEach(el => {
                            el.style.scrollBehavior = 'unset';
                        });
                    }, 200);

                    // 目标tab超出可视容器范围
                    if(dirConfig.dir === 1) { // 右边界
                        this.selectors.container.scrollLeft = this.selectors.container.scrollLeft - dirConfig.value + 60
                    } else {
                        requestAnimationFrame(() => {
                            this.selectors.container.scrollLeft = this.selectors.container.scrollLeft + dirConfig.value
                        })
                    }
                })

                this.selectors.prev_btn.addEventListener("click", () => {
                    const active_tab = this.querySelector(".jky-tabs-item.curr_tab")
                    const prev_tab = active_tab.previousElementSibling;
                    if(!prev_tab || !prev_tab.classList.contains("jky-tabs-item")) return;
                    if(!prev_tab) return;
                    const scrollEl = this.querySelector('.jky-tabs-scroll');
                    const dirConfig = this.isCloserToLeftOrRight(prev_tab, scrollEl);
                    const isIn = this.isElementInsideParent(prev_tab, scrollEl);

                    setTimeout(() => {
                        const index = Array.from(prev_tab.parentElement.children).indexOf(prev_tab);
                        if(index === this.querySelectorAll(".jky-tabs-item").length - 1) {
                            this.selectors.next.classList.add("unvisible")
                            this.selectors.prev.classList.remove("unvisible")
                        }
                        if(index === 0) {
                            this.selectors.prev.classList.add("unvisible")
                            this.selectors.next.classList.remove("unvisible")
                        }

                        this.querySelectorAll('.jky-tabs-item').forEach(el => {
                            el.classList.remove('curr_tab');
                        });
                        prev_tab.classList.add("curr_tab")
                    }, 120);
                    if(isIn) return
                    this.querySelectorAll('.jky-tabs-scroll-inner').forEach(el => {
                        el.style.scrollBehavior = 'smooth';
                    });
                    setTimeout(() => {
                        this.querySelectorAll('.jky-tabs-scroll-inner').forEach(el => {
                            el.style.scrollBehavior = 'unset';
                        });
                    }, 200);
                    // 目标tab超出可视容器范围
                    if(dirConfig.dir === 1) { // 右边界
                        this.selectors.container.scrollLeft = this.selectors.container.scrollLeft - dirConfig.value
                    } else {
                        this.selectors.container.scrollLeft = this.selectors.container.scrollLeft + dirConfig.value - 60
                    }
                })

                if(this.isProdctTab) {
                    setTimeout(() => {
                        this.handleHash()
                    }, 200)
                }
            }

            slideToVisiable(next_tab) {
                const scrollEl = this.querySelector('.jky-tabs-scroll');
                const dirConfig = this.isCloserToLeftOrRight(next_tab, scrollEl);
                const isIn = this.isElementInsideParent(next_tab, scrollEl);

                // 目标tab超出可视容器范围
                if(isIn) return
                this.querySelectorAll('.jky-tabs-scroll-inner').forEach(el => {
                    el.style.scrollBehavior = 'smooth';
                });
                setTimeout(() => {
                    this.querySelectorAll('.jky-tabs-scroll-inner').forEach(el => {
                        el.style.scrollBehavior = 'unset';
                    });
                }, 200);

                if (dirConfig.dir === 1) { // 右边界
                    this.selectors.container.scrollLeft = this.selectors.container
                        .scrollLeft - dirConfig.value
                } else {
                    requestAnimationFrame(() => {
                        this.selectors.container.scrollLeft = this.selectors
                            .container.scrollLeft + dirConfig.value
                    })
                }
            }

            setTabsUnderline() {
                const tabs_under = this.querySelector('.jky-tabs-slideline .jky-tabs-slideline--inner');
                const active_tab = this.querySelector('.jky-tabs-item.active');
                if (!tabs_under || !active_tab) return;
                tabs_under.style.width = active_tab.offsetWidth + 'px';
                tabs_under.style.left = active_tab.offsetLeft + 'px';
            }

            isCloserToLeftOrRight(element, parentElement) { // 判断元素靠近左边界还是右边界
                var elementRect = element.getBoundingClientRect();
                var parentRect = parentElement.getBoundingClientRect();

                if (elementRect.x - parentRect.x < 0) {
                    return {
                        dir: -1,
                        value: elementRect.x - parentRect.x
                    }
                } else {
                    return {
                        dir: 1,
                        value: parentRect.right - elementRect.right
                    }
                }
            }
            isElementInsideParent(element, parentElement) { // 判断元素是否在内部
                var elementRect = element.getBoundingClientRect();
                var parentRect = parentElement.getBoundingClientRect();

                var isInside = (
                    elementRect.left >= parentRect.left &&
                    elementRect.top >= parentRect.top &&
                    elementRect.right <= parentRect.right &&
                    elementRect.bottom <= parentRect.bottom
                );
                return isInside;
            }
            move() {
                let doc = this;
                let html = this.selectors.container;
                let content = this.selectors.container;
                doc.startime = 0
                doc.endtime = 0
                // 禁止选中文字
                doc.onselectstart = function () { return false; };

                let startScroll = 0;
                let startX = 0;
                let previousX = 0; // 保存上一次的clientX坐标
                let currentX = 0; // 获取每次移动的位置
                let velocity = 0; // 控制速度
                let direction = 0; // 控制左右滑动
                let momentum = 0.875; // 控制滑动距离
                let momentumInterval = null;
                let velocityInterval = null;

                /**
                    * 鼠标移动事件
                    **/
                function f(event) {
                    // 获取每次移动的位置
                    currentX = doc.isMobile ? event.touches[0].clientX : event.clientX;
                    html.scrollLeft = startScroll + (startX - currentX);

                    if(html.scrollWidth <= html.scrollLeft + html.clientWidth  && html.scrollLeft > 0) { // 滚动到最右边
                        doc.selectors.next.classList.add("unvisible")
                        doc.selectors.prev.classList.remove("unvisible")
                    }

                    if(html.scrollLeft <= 0) { // 滚动到最左边
                        doc.selectors.prev.classList.add("unvisible")
                        doc.selectors.next.classList.remove("unvisible")
                    }
                }

                /**
                    * 鼠标离开.content
                    **/
                content.onmouseleave = function () {
                    /**
                        * 移除.content的鼠标移动事件
                        * @see f
                        **/
                    content.removeEventListener(doc.onmousemove_event, f);

                };

                /**
                    * 鼠标点击事件
                    **/
                content[doc.onmousedown_event] = function (event) {
                    doc.startime = event.timeStamp

                    startScroll = html.scrollLeft;
                    startX = doc.isMobile ? event.touches[0].clientX : event.clientX;

                    previousX = startX;
                    currentX = startX;
                    clearInterval(velocityInterval);
                    velocityInterval = setInterval(function () {
                        // previousX保存上一次移动鼠标的clientX值
                        // 慢速移动时currentX与previousX数值相同或者差值较小（慢速移动鼠标一直在一个点上）
                        // 快速滑动时鼠标左滑previousX大于currentX，右滑currentX大于previousX
                        // 原理：当快速移动时，松开鼠标的时候已经不在当时点击的点位上，50毫秒后就出现了2个变量的数值差
                        // 原因：鼠标移动时，不会存储所有的移动信息。尤其是在快速移动鼠标时
                        velocity = Math.abs(currentX - previousX);

                        // 正负数转换用于控制左右滑动
                        // 左滑动为正数，右滑动为负数
                        direction = currentX > previousX ? -1 : 1;

                        previousX = currentX;
                    }, 50);

                    /**
                        * .content添加鼠标移动事件
                        * @see f
                        **/
                    this.addEventListener(doc.onmousemove_event, f);
                };

                /**
                    * 松开鼠标事件
                    **/
                content[doc.onmouseup_event] = function (event) {
                    let num = 0;
                    clearInterval(velocityInterval);
                    clearInterval(momentumInterval);
                    num = velocity;
                    // 鼠标松开后开始执行滑动
                    momentumInterval = setInterval(function () {
                        // 滑动距离
                        // 滑动距离依次减小
                        html.scrollLeft = html.scrollLeft + num * direction;

                        // 数值依次减小
                        num *= momentum;

                        // 小于1销毁定时器，滑动结束
                        if (Math.abs(num) < 1) {
                            clearInterval(momentumInterval);
                        }
                    }, 15);

                    /**
                        * 移除.content的鼠标移动事件
                        * @see f
                        **/
                    content.removeEventListener(doc.onmousemove_event, f);
                    doc.endtime = event.timeStamp
                };
            }

            handleHash() {
                if(!this.isProdctTab) return
                const hash = location.hash.replace("#", "");
                let target = ''
                if(!location.hash || hash.indexOf("product_tab_") === -1) {
                    target = null
                } else {
                    target = hash
                }
                if (target) {
                    const el = this.querySelector(`.jky-tabs-item[data-cate="${target}"]`);
                    el && el.click();
                }
            }
        })
    }

    // 深色浅色块交叉
    function getPro(element) {
        const style = window.getComputedStyle(element);
        const index = Number(style.getPropertyValue('--translate-active')) || 0;
        return index
    }
    function invertNavigation() {
        const nav = productTabsBox;

        function didChangeViewport() {
            const ele = document.querySelector(".inner--container")
            if (!ele) return

            const index = getPro(ele)
            const doc = document.querySelectorAll('.produc-detail--contetn_item')[index];
            const elements = Array.from(doc.querySelectorAll(".product-block-section"));
            const isMobile = window.innerWidth < 1024;

            const slide = elements.find((element) => {
                const MARGIN = isMobile ? 45.0 : 65.0;
                const {
                    top,
                    bottom
                } = element.getBoundingClientRect();
                return top < MARGIN && bottom > MARGIN;
            });

            if(type_column) {
                const innerDom = document.querySelector(".inner--container_column")
                if(!innerDom) return
                const contents = Array.from(innerDom.querySelectorAll(".produc-detail--contetn_item"));
                const curr_content = contents.find((element) => {
                    const MARGIN = isMobile ? 25.0 : 65.0;
                    const {
                        top,
                        bottom
                    } = element.getBoundingClientRect();
                    return top < MARGIN && bottom > MARGIN;
                });

                if(curr_content) {
                    const tabs = getTabs();
                    try {
                        const index = Array.from(curr_content.parentElement.children).indexOf(curr_content);
                        tabs.forEach(el => el.classList.remove('active'));
                        if (tabs[index]) {
                            tabs[index].classList.add('active');
                        }

                        !tabs_is_mobile && setTabsUnderline()

                        const product_tabs = document.querySelector(".product-tabs-container jky-tabs")
                        if(product_tabs && tabs_is_mobile) {
                            product_tabs.querySelectorAll('.jky-tabs-item').forEach(el => {
                                el.classList.remove('curr_tab', 'active');
                            });

                            const items = product_tabs.querySelectorAll('.jky-tabs-item');
                            if (items[index]) {
                                items[index].classList.add('active', 'curr_tab');
                            }
                            product_tabs?.setTabsUnderline()
                        }
                    } catch(e) {
                        tabs.forEach(el => el.classList.remove('active'));
                        !tabs_is_mobile && setTabsUnderline()
                    }
                }
            }

            if (slide) {
                if (isMobile && slide.dataset.invertMobile) {
                    const shouldInvertMobile = slide.dataset.invertMobile === "true";
                    nav.classList.toggle("inverted", shouldInvertMobile);
                } else {
                    if(slide.dataset.invert) {
                        nav.classList.add("inverted")
                    } else {
                        nav.classList.remove("inverted")
                    }
                }
            } else {
                nav.classList.remove("inverted")
            }
        }

        window.addEventListener("scroll", didChangeViewport, { passive: true });
        didChangeViewport();

        return function destroyInvertNavigation() {
            window.removeEventListener("scroll", didChangeViewport);
        };
    };
    setTimeout(() => invertNavigation(), 200)
    // 深色浅色块交叉
})