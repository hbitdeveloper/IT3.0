if (!customElements.get("v5-pdp-compare")) {
    class V5PdpCompare extends HTMLElement {
        constructor() {
            super();
            this.DOM = {
                addToCartList: []
            };
            this.isMobile = window.innerWidth < 1024;
            this.num = 0
            this._handlers = new Map(); // 存事件处理器，方便解绑
        }

        connectedCallback() {
            // 当组件挂载到 DOM 时执行
            this.DOM.addToCartList = this.querySelectorAll("[compare-add-to-cart]");
            this.num = this.getAttribute('data-num')
            if (Number(this.num) > 1 && this.isMobile) this.initSwiper()
            this.bindEvents();
        }

        disconnectedCallback() {
            // 当组件从 DOM 移除时解绑事件，防止内存泄露
            this.unbindEvents();
        }

        bindEvents() {
            const handler = (e) => {
                const btn = e.target.closest("[compare-add-to-cart]");
                if (btn) this.addToCart(btn);
            };
            this.addEventListener("click", handler);
            this._handlers.set(this, handler);
        }

        unbindEvents() {
            const handler = this._handlers.get(this);
            if (handler) this.removeEventListener("click", handler);
            this._handlers.clear();
        }

        async addToCart(el) {
            el.classList.add("btn--loading");
            const cart = document.querySelector('cart-drawer,jky-cart');
            try {
                const { id } = el.dataset
                const response = await fetch('/cart/add.js', {
                    credentials: 'same-origin',
                    headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json' },
                    method: 'POST',
                    body: JSON.stringify({ items: [{ id, quantity: 1 }], ...(fixRefreshCartDom ? fixRefreshCartDom() : {}) })
                });
                const data = await response.json();

                if (cart?.renderContents) {
                    cart.renderContents(data);
                } else {
                    window.location.href = '/cart';
                }
            } catch (e) {
                const msg = await e.json();
                msg?.message && pushErrorMessage(msg.message);
            } finally {
                el.classList.remove("btn--loading")
                cart?.classList.contains('is-empty') && cart.classList.remove('is-empty');
            }
        }
        
        // 初始化swiper
        initSwiper() {
            const swiperDOM = this.querySelector('.v5-pdp-compare-swiper') || null
            if(swiperDOM) {
                new Swiper(swiperDOM, {
                    spaceBetween: 24,
                    slidesPerView: 1.2,
                    loop: true
                });
            }
        }
    }

    customElements.define("v5-pdp-compare", V5PdpCompare);
}