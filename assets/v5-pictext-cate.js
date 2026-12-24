if (!customElements.get('jky-pictext-cate')) {
    class JkyPictextCate extends HTMLElement {
        constructor() {
            super();
        }

        connectedCallback() {
            this.isSingle = !!this.querySelector(".v5-pictext-cate-single")
            this.cates = this.querySelectorAll(".v5-pictext-cate-left__item");
            this.mainCates = this.querySelectorAll(".v5-pictext-cate-content");

            if(this.isSingle) {
                this.loadImags(this.querySelector(".v5-pictext-cate-single"));
            } else {
                this.toggleCate();
                setTimeout(() => {
                    // 直接执行切换逻辑，不使用 click()，避免触发埋点上报
                    if (this.cates[0] && !this.querySelector(".v5-pictext-cate-left__item.active")) {
                        this.activateCate(this.cates[0]);
                    }
                }, 200)
            }
        }

        // 分类无障碍交互：统一响应键盘和讲述人激活，切换后聚焦右侧首张可见卡片；初始化不抢焦点，Esc 由顶部菜单统一处理。
        toggleCate() {
            this.cates.forEach(item => {
                item.addEventListener("click", () => {
                    this.activateCate(item);
                    requestAnimationFrame(() => {
                        const panel = this.querySelector('.v5-pictext-cate-content.active');
                        const card = panel && [...panel.querySelectorAll('a[href]')].find(link =>
                            link.getClientRects().length && getComputedStyle(link).visibility !== 'hidden');
                        card?.focus({ preventScroll: true });
                    });
                });
            })
        }

        /**
         * 切换到指定的分类项
         * 点击与初始化首项共用同一套逻辑，初始化时直接调用本方法以避免触发 click 事件带来的埋点上报
         * @param {HTMLElement} item - 带 anchor-cate 的分类项
         */
        activateCate(item) {
            this.toggleActiveClass(this.cates, item, 'active');
            this.cates.forEach(cate => cate.setAttribute("aria-pressed", String(cate === item)));
            const target = item.getAttribute("anchor-cate");
            const main = this.querySelector(`[target-cate="${target}"]`);
            if(target && main) {
                this.toggleActiveClass(this.mainCates, main, 'active');
                this.loadImags(main);
            }
        }

        loadImags(container) {
            if(container.hasAttribute("lazy-loded")) return
            const imgs = container.querySelectorAll(".v5-pictext-cate-card_img [data-src]");

            imgs.forEach(img => {
                img.setAttribute("src", img.getAttribute("data-src"));
                img.removeAttribute("data-src");
                img.classList.add("img-loading");
                img.addEventListener("load", () => {
                    img.classList.add("img-loaded");
                    img.parentElement.classList.add("img-inited");
                });
            })

            container.setAttribute("lazy-loded", "")
        }

        toggleActiveClass(doms, targetElement, className) {
            doms.forEach(el => el.classList.remove(className));
            targetElement.classList.add(className);
        }
    }
    customElements.define("jky-pictext-cate", JkyPictextCate);
}
