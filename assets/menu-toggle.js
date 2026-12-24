if (!customElements.get('menu-toggle')) {
    class MenuToggle extends HTMLElement {
        // 监听菜单展开状态变化，同步抽屉子菜单的交互权限和 aria-expanded 状态。
        static observedAttributes = ['class'];

        attributeChangedCallback() {
            this.syncPanel();
            this.trigger?.setAttribute('aria-expanded', String(this.classList.contains('active')));
        }
        constructor() {
            super();
            this._clickLocked = false;      // 点击锁
            this._lockDelay = 300;          // 锁定时间(ms)，可按动画时长调整
            this._lockTimer = null;
            this._onTriggerClick = this._onTriggerClick.bind(this);
        }

        connectedCallback() {
            this.init();
        }

        disconnectedCallback() {
            // 元素移除时清理监听和定时器
            if (this.trigger) {
                this.trigger.removeEventListener("click", this._onTriggerClick);
            }
            clearTimeout(this._lockTimer);
            this._clickLocked = false;
        }

        init() {
            const trigger = this.querySelector(".v5-header-main__shop-item,.menu-toggle--trigger");
            if (!trigger) return;

            // 避免 connectedCallback 重复执行时重复绑定
            if (this.trigger) {
                this.trigger.removeEventListener("click", this._onTriggerClick);
            }

            this.trigger = trigger;
            this.syncPanel();
            this.trigger.setAttribute('aria-expanded', String(this.classList.contains('active')));
            this.trigger.addEventListener("click", this._onTriggerClick);
        }

        _onTriggerClick() {
            // 锁定期间忽略点击
            if (this._clickLocked) return;
            this._clickLocked = true;

            this.classList.toggle("active");
            this.syncPanel();
            this.trigger.setAttribute('aria-expanded', String(this.classList.contains('active')));
            this.loadImags(this.querySelector(".menu-toggle-content"));

            // 一段时间后解锁
            this._lockTimer = setTimeout(() => {
                this._clickLocked = false;
            }, this._lockDelay);
        }

        close() {
            this.classList.remove("active");
            this.syncPanel();
            this.trigger?.setAttribute('aria-expanded', 'false');
            this.querySelectorAll(".menu-toggle-subitem").forEach(el => el.classList.remove('active'));
        }

        syncPanel() {
            const panel = this.querySelector('.menu-toggle-content');
            // 仅对抽屉内的折叠子菜单同步 inert，避免影响桌面下拉菜单展开后的鼠标悬浮交互。
            if (panel && this.closest('drawer-dialog')) {
                panel.inert = !this.classList.contains('active');
            }
        }

        loadImags(container) {
            if (!container || container.hasAttribute("lazy-loded")) return;
            const imgs = container.querySelectorAll("[data-src]");

            imgs.forEach(img => {
                img.setAttribute("src", img.getAttribute("data-src"));
                img.removeAttribute("data-src");
                img.classList.add("img-loading");
                img.addEventListener("load", () => {
                    img.classList.add("img-loaded");
                    img.parentElement.classList.add("img-inited");
                }, { once: true });
            });

            container.setAttribute("lazy-loded", "");
        }
    }
    customElements.define('menu-toggle', MenuToggle);
}