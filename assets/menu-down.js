if (!customElements.get('menu-down')) {
    class MenuDown extends HTMLElement {
        constructor() {
            super();
            this.timer = null;
            this.animationTimer = null;
            
            this.handleClick = this.handleClick.bind(this);
            this.handleMouseEnter = this.handleMouseEnter.bind(this);
            this.handleMouseLeave = this.handleMouseLeave.bind(this);
            this.docClick = this.docClick.bind(this);
            this.handleKeydown = this.handleKeydown.bind(this);
        }

        connectedCallback() {
            this.trigger = this.querySelector("[trigger]");
            this.content = this.querySelector("[trigger-content]");
            
            this.unDocClickAble = this.getAttribute("doc") === "false";
            this.init_open = this.getAttribute("init") === "open";

            if (this.trigger && this.content) {
                this.initEvents();
                this.init_open && this.open(0);
            }
        }

        disconnectedCallback() {
            if (this.trigger) {
                this.trigger.removeEventListener("click", this.handleClick);
                this.removeEventListener("mouseenter", this.handleMouseEnter);
                this.removeEventListener("mouseleave", this.handleMouseLeave);
            }
            document.removeEventListener("click", this.docClick);
            this.removeEventListener("keydown", this.handleKeydown);

            clearTimeout(this.timer);
            clearTimeout(this.animationTimer);
            this.timer = null;
            this.animationTimer = null;
        }

        initEvents() {
            if (this.trigger.hasAttribute("aria-expanded")) {
                this.addEventListener("keydown", this.handleKeydown);
            }
            const canHover = window.matchMedia('(hover: hover)').matches;

            if (canHover) {
                this.addEventListener("mouseenter", this.handleMouseEnter);
                this.addEventListener("mouseleave", this.handleMouseLeave);
                
                this.trigger.addEventListener("click", this.handleClick);
            } else {
                this.trigger.addEventListener("click", this.handleClick);
            }

            if (!this.unDocClickAble) {
                document.addEventListener("click", this.docClick);
            }
        }

        handleKeydown(event) {
            // 支持回车或空格打开下拉菜单并聚焦内部控件，按 Esc 关闭并将焦点还给触发按钮。
            if (event.key === "Escape" && this.hasAttribute("open")) {
                event.preventDefault();
                event.stopPropagation();
                this.close();
                this.trigger.focus();
                return;
            }

            if (event.key !== "Enter" && event.key !== " ") return;
            const action = event.target.closest('div[role="button"][tabindex="0"]');
            if (action !== this.trigger && !this.content.contains(action)) return;
            event.preventDefault();
            if (event.repeat) return;

            if (action === this.trigger) {
                clearTimeout(this.timer);
                this.closeSearch();
                this.open(null, () => {
                    this.content.querySelector('a[href], div[role="button"][tabindex="0"]')?.focus();
                });
            } else {
                action.click();
            }
        }

        closeSearch() {
            const search = document.querySelector('v5-header-search');
            if (!search) return;
            search.close && search.close();
            search.innerDOM?.querySelector?.(".search-modal__close-button")?.click?.();
        }

        handleClick(e) {
            e.stopPropagation();
            if (this.hasAttribute("open")) {
                this.close();
            } else {
                this.closeSearch();
                this.open();
            }
        }

        handleMouseEnter() {
            clearTimeout(this.timer);

            const search = document.querySelector('v5-header-search');
            const isSearchOpen = !!(search && search.innerDOM?.hasAttribute?.('open'));

            if (isSearchOpen) {
                this.closeSearch();
                this.timer = setTimeout(() => {
                    this.open();
                }, 300);
            } else {
                this.open();
            }
        }

        handleMouseLeave() {
            this.timer = setTimeout(() => {
                this.close();
            }, 0);
        }

        open(delayOverride = null, onOpen) {
            if (this.content.style.display === "block" && !this.classList.contains("closing")) {
                onOpen?.();
                return;
            }
             
            if (this.timer) clearTimeout(this.timer);

            let delay_time = delayOverride !== null ? delayOverride : 0;
            
            if (this.classList.contains("closing")) {
                delay_time = 300;
            }

            this.timer = setTimeout(() => {
                this.classList.remove("closing");
                this.classList.add("opending");
                this.setAttribute("open", "true");
                this.setAttribute("aria-expanded", "true");
                if (this.trigger.hasAttribute("aria-expanded")) {
                    this.trigger.setAttribute("aria-expanded", "true");
                }
                
                this.content.style.display = "block";
  
                const height = this.content.scrollHeight;
                this.content.style.maxHeight = height + 'px';
                onOpen?.();

                this.animationTimer = setTimeout(() => {
                    this.classList.remove("opending");
                }, 300);
            }, delay_time);
        }

        close(delayOverride = null) {
            if (!this.hasAttribute("open")) return;
            
            if (this.timer) clearTimeout(this.timer);
            clearTimeout(this.animationTimer);

            // let delay_time = delayOverride !== null ? delayOverride : 0;
            
            // if (this.classList.contains("opending")) {
            //     delay_time = 300;
            // }

            this.timer = setTimeout(() => {
                this.classList.remove("opending");
                this.classList.add("closing");
                this.removeAttribute("open");
                this.setAttribute("aria-expanded", "false");
                if (this.trigger.hasAttribute("aria-expanded")) {
                    this.trigger.setAttribute("aria-expanded", "false");
                }
                
                this.content.style.maxHeight = '0';

                this.animationTimer = setTimeout(() => {
                    if (!this.hasAttribute("open")) {
                        this.content.style.display = 'none';
                        this.classList.remove("closing");
                    }
                }, 0);
            // }, delay_time);
            }, 0);
        }

        docClick(e) {
            clearTimeout(this.timer);
            if (this.contains(e.target)) return;
            if (this.hasAttribute("open")) {
                this.close();
            }
        }
    }
    customElements.define("menu-down", MenuDown);
}