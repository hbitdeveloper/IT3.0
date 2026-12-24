if (!customElements.get('drawer-dialog')) {
    class DrawerDialog extends HTMLElement {
        static observedAttributes = ['open', 'closing'];
        static openDrawers = [];

        attributeChangedCallback() {
            this.syncInert();
        }

        syncInert() {
            // 关闭抽屉时禁用内部交互，打开时恢复，避免隐藏菜单进入 Tab 顺序。
            this.inert = !this.hasAttribute('open') || this.hasAttribute('closing');
        }
        static baseZIndex = 20000;
        constructor() {
            super();
            this.openCallback = null;
            this.closeAll = this.hasAttribute("data-close-all"); // 是否关闭所有嵌套的子drawer组件
            this.closeBtn = this.querySelector('.drawer__close-btn'); // drawer内部关闭按钮
            this.closeBtn && this.closeBtn.addEventListener('click', this.hide.bind(this));
            this.breaking = false;

            this.addEventListener('click', (event) => {
                if (event.target === this || event.target.classList.contains('drawer__overlay')) {
                    this.hide();
                }
            });

            this.handleKeyDown = this.handleKeyDown.bind(this);
        }

        connectedCallback() {
            this.syncInert();
            this.menuBreakpoint ||= window.matchMedia('(min-width: 1024px)');
            this.onMenuBreakpoint ||= () => {
                // 切换到桌面时关闭移动端菜单，避免隐藏抽屉继续持有焦点或参与 Tab。
                if (this.menuBreakpoint.matches && this.isMobileMenu && this.hasAttribute('open')) this.hide();
                this.syncInert();
            };
            this.menuBreakpoint.addEventListener('change', this.onMenuBreakpoint);
            this.onMenuBreakpoint();
            if (!this.moved) {
                this.moved = true;
                document.addEventListener('keydown', this.handleKeyDown);
            }

            // 初始化默认方向，如果没有设置，默认为 right
            !this.hasAttribute('placement') && this.setAttribute('placement', 'right');
        }

        disconnectedCallback() {
            document.removeEventListener('keydown', this.handleKeyDown);
            this.menuBreakpoint?.removeEventListener('change', this.onMenuBreakpoint);
            this.moved = false;
        }

        get isMobileMenu() {
            return this.id === 'Drawer__header_main' || this.id.startsWith('Drawer__shop-menu-cate--') || Boolean(this.parentMenuDrawer);
        }

        getMenuFocusables() {
            return getFocusableElements(this).filter((element) =>
                element.tabIndex >= 0 && !element.closest('[inert], [hidden], [aria-hidden="true"]') &&
                element.getClientRects().length && getComputedStyle(element).visibility === 'visible'
            );
        }

        handleKeyDown(event) {
            const current = DrawerDialog.openDrawers.filter(drawer => !drawer.hasAttribute('closing')).at(-1);
            if (current !== this || !this.hasAttribute('open') || event.defaultPrevented) return;

            if (this.isMobileMenu && event.key === 'Tab') {
                const items = this.getMenuFocusables();
                const index = items.indexOf(document.activeElement);
                const boundary = event.shiftKey ? index === 0 : index === items.length - 1;
                if (index < 0 || boundary) {
                    event.preventDefault();
                    const target = (event.shiftKey ? items.at(-1) : items[0]) || this;
                    target.focus();
                }
                return;
            }
            if (this.isMobileMenu && (event.key === 'Enter' || event.key === ' ') &&
                this.contains(event.target) &&
                event.target.matches?.('[data-drawer-keyboard-action]')) {
                event.preventDefault();
                if (!event.repeat) event.target.click();
                return;
            }
            if (event.key === 'Escape') {
                this.hide();
                event.stopImmediatePropagation();
            }
        }

        show(opener) {
            this.openedBy = opener;
            const parent = opener?.closest('drawer-dialog');
            this.parentMenuDrawer = parent?.isMobileMenu ? parent : null;
            const isHeaderMenu = this.isMobileMenu;
            if (isHeaderMenu) {
                removeTrapFocus();
                this.setAttribute('role', 'dialog');
                this.setAttribute('aria-modal', 'true');
                this.tabIndex = -1;
                opener?.setAttribute('aria-expanded', 'true');
                if (this.parentMenuDrawer) {
                    this.parentMenuDrawer.removeAttribute('aria-modal');
                    const label = opener.textContent.trim();
                    if (label) this.setAttribute('aria-label', label);
                }
                this.querySelectorAll('.drawer__close-btn, drawer-opener[data-drawer] .drawer-opener--trigger, menu-toggle .v5-header-main__shop-item, menu-toggle .menu-toggle--trigger').forEach((trigger) => {
                    if (trigger.matches('button, a[href], summary')) return;
                    trigger.setAttribute('role', 'button');
                    trigger.setAttribute('data-drawer-keyboard-action', '');
                    trigger.tabIndex = 0;
                });
            }
            // 1. 锁定 Body 滚动
            try {
                jkyUtils.disablePageScroll();
            } catch (error) {
                console.warn('drawer-dialog error:', error);
                document.body.classList.add('overflow-hidden');
            }
            // 2. 层级管理：加入堆栈
            DrawerDialog.openDrawers.push(this);
            // 3. 动态计算 Z-Index：基础值 + (层级 * 10)
            const currentZIndex = DrawerDialog.baseZIndex + (DrawerDialog.openDrawers.length * 10);
            this.style.zIndex = currentZIndex;

            // 4. 显示
            this.setAttribute('open', '');
            this.openCallback && this.openCallback(this)
            
            // 5. 焦点管理
            if (isHeaderMenu) {
                const items = this.getMenuFocusables();
                const back = this.parentMenuDrawer && items.find(item => item.matches('.drawer__close-btn'));
                (back || items[0] || this).focus();
            } else {
                setTimeout(() => {
                    if (!this.hasAttribute('open') || this.hasAttribute('closing') || DrawerDialog.openDrawers.at(-1) !== this) return;
                    const firstFocusableElement = this.querySelector('.drawer__close-btn') || this.querySelector('button, a, input');
                    if (firstFocusableElement) trapFocus(this, firstFocusableElement);
                }, 100);
            }

            // 6. 移动端 图片懒加载执行
            if(this.id === 'Drawer__header_main'){
              this.querySelectorAll('.header-v5-pic [data-src], .header-v5-pic [data-srcset]').forEach((pic) => {
                if(pic.type === 'image'){
                  pic.src = pic.dataset.src 
                  pic.removeAttribute('data-src');
                } else {
                  pic.setAttribute('srcset', pic.dataset.srcset);
                  pic.removeAttribute('data-srcset');
                }
              });
            }
        }

        hide() {
            if(this.breaking) return
            this.setAttribute('closing', 'true');
            // 1. 移除焦点捕获，归还焦点给触发器
            if (this.isMobileMenu) {
                this.removeAttribute('aria-modal');
                if (this.parentMenuDrawer?.hasAttribute('open') && !this.parentMenuDrawer.hasAttribute('closing')) {
                    this.parentMenuDrawer.setAttribute('aria-modal', 'true');
                }
                this.openedBy?.setAttribute('aria-expanded', 'false');
            }
            removeTrapFocus(this.openedBy);

            setTimeout(() => {
                // 去重DrawerDialog.openDrawers【fix: js重复open drawer情况】
                DrawerDialog.openDrawers = [...new Set(DrawerDialog.openDrawers)];
                this.removeAttribute('open');
                this.removeAttribute('closing');
                this.style.zIndex = ''; // 清除内联 z-index

                // 2. 层级管理：从堆栈移除
                // 注意：这里简单的 pop 假设关闭顺序是后进先出。如果是随机关闭，需要用 filter
                const index = DrawerDialog.openDrawers.indexOf(this);
                if (index > -1) {
                    DrawerDialog.openDrawers.splice(index, 1);
                }

                // 3. 只有当没有其他打开的抽屉时，才恢复 Body 滚动
                if (DrawerDialog.openDrawers.length === 0) {
                    try {
                        jkyUtils.enablePageScroll();
                    } catch (error) {
                        console.warn('drawer-dialog error:', error);
                        document.body.classList.remove('overflow-hidden');
                    }
                }
                
                this.dispatchEvent(new CustomEvent('drawerClosed'));
            }, 300);

            this.openedBy && this.openedBy.classList.remove("active");

            if(this.openedBy) {
                if(this.openedBy.parentElement.nodeName !== 'DRAWER-OPENER') return
                const parentElement = this.openedBy.parentElement
                parentElement?.drawer?.closeAll && document.querySelector("header-v5").classList.remove("top__index")
            }
        }
    }
    window.DrawerDialog = DrawerDialog
    customElements.define('drawer-dialog', DrawerDialog);
}

if (!customElements.get('drawer-opener')) {
    class DrawerOpener extends HTMLElement {
        constructor() {
            super();
            this.trigger = this.querySelector('.drawer-opener--trigger');
            this.handleClick = this.handleClick.bind(this);
        }
        connectedCallback() {
            this.trigger && this.trigger.addEventListener('click', this.handleClick);
        }
        disconnectedCallback() {
            this.trigger && this.trigger.removeEventListener('click', this.handleClick);
        }
        handleClick() {
            this.drawerSelector = this.getAttribute('data-drawer');
            this.drawer = document.querySelector(this.drawerSelector);

            if (this.drawer && !(this.drawer.id === 'Drawer__header_main' && this.drawer.hasAttribute('closing'))) {
                if(this.trigger.classList.contains("active")) {
                    this.trigger.classList.remove("active");

                    if(this.drawer.closeAll) {
                        DrawerDialog.openDrawers.forEach((item, index) => {
                            if(item.hasAttribute("open")) {
                                setTimeout(() => item.hide(), 100 * index)
                            }
                        })

                        this.drawer.closeAll && document.querySelector("header-v5").classList.remove("top__index")
                    } else {
                        this.drawer.hide();
                    }
                } else {
                    this.drawer.closeAll && document.querySelector("header-v5").classList.add("top__index")
                    this.drawer.show(this.trigger);
                    this.trigger.classList.add("active");
                }
            }
        }
    }
    customElements.define('drawer-opener', DrawerOpener);
}