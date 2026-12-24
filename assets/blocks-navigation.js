/**
 * 二级导航 jky-navigation
 *
 * 职责边界（重写后）：
 * 1. 本组件只负责「显隐时机」：pos_overflow 越过第一个锚点后才显示、越过最后一个锚点后隐藏、
 *    以及固定后给占位容器补高度、跟随滚动高亮当前 tab。
 * 2. 「吸附定位 + 把 header 顶出屏幕」由全局联动模块 sticky-header-nav-linkage.js 负责：
 *    .blocks-navs 带有 .cal_scroll_target，联动会按
 *      headerTop = clamp(docTop - scrollY - headerH, [-headerH, 0])
 *      navTop    = clamp(docTop - scrollY, [0, headerH])
 *    让 header 随二级导航抵达而逐步上滑出视口，二级导航同步顶到 top: 0。
 *    本组件不再读写 .blocks-navs 的 position / top，避免两边互相覆盖。
 * 3. 滚动帧内只做纯算术：几何量在 measure() 里换算成「文档坐标」缓存后每帧只做减法比较，
 *    并且只在状态真正变化时才写 DOM，滚动过程中不做 getComputedStyle / querySelectorAll。
 */
if (!customElements.get("jky-navigation")) {
    var HEADER_SELECTOR = 'header-v5, .shopify-section.jky-header, jky-header, .site-header';

    function readHeaderVarSig() {
        // 读行内 style 不触发样式重算，成本极低
        const rs = document.documentElement.style;
        return (rs.getPropertyValue("--jky-header-h") || "") + "|" + (rs.getPropertyValue("--header-height") || "");
    }

    function readHeaderHeight() {
        // --jky-header-h / --header-height 由各版本 header 维护，只在 measure() 里读取
        var readVar = function (el, name) {
            return parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0
        };
        var root = document.documentElement;
        return Math.max(
            readVar(root, '--jky-header-h'),
            readVar(document.body, '--jky-header-h'),
            readVar(root, '--header-height')
        );
    }

    class JkyNavigation extends HTMLElement {
        constructor() {
            super();
            this.items = this.querySelectorAll(".navigation-item");
            this.container = this.querySelector(".navigation--container");
            this.mode = this.getAttribute("mode");
            this.prevBtn = this.querySelector(".navigation--prev");
            this.nextBtn = this.querySelector(".navigation--next");
            this.activeIndex = 0;
            this.scrolling = false;

            // ---- 缓存区：几何量只在 measure() 中读取 ----
            this._dirty = true;      // 需要重新测量
            this._hasLayout = false; // 当前是否有布局盒（pos_overflow 未触发时是 display:none）
            this._lineDirty = false; // 高亮线几何量已失效，可见后需要补算
            this._raf = 0;
            this._headerH = 0;
            this._navH = 0;          // this.offsetHeight
            this._navsH = 0;         // .blocks-navs.offsetHeight（占位高度用它，与联动模块取值保持一致）
            this._mainTop = 0;
            this._anchors = [];      // [{anchor, top, bottom}]，文档坐标
            this._shown = null;
            this._spacer = -1;
            this._loadedTimer = 0;

            // ---- 稳定引用：bind 每次都会生成新函数，导致 removeEventListener 失效 ----
            this._onScroll = () => this.requestFrame();
            this._onFrame = () => this.onFrame();
            this._onResize = () => this.invalidate();
            this._onLoad = () => this.invalidate();
            this._onRelayout = () => this.invalidate();
            this._onItemClick = (e) => this.handleTabClick(e);
            this._onKeydown = (e) => this.handleKeydown(e);
            this._onPrev = () => this.slidePrev();
            this._onNext = () => this.slideNext();
            this._onScrollerScroll = () => this.syncScrollEdge();
            this._onBlockSelect = (e) => this.handleBlockSelect(e);
        }

        connectedCallback() {
            if (!this.items.length) return
            this._navs = this.closest(".blocks-navs");
            this._main = this.closest(".blocks-nav-main");
            this._scroller = this.querySelector(".navigation-inner>.w-full");
            if (!this._navs || !this._main) return

            // pos_overflow 初始带 hidden（display:none），此时元素没有布局盒，
            // updateUnderLine() 必须跳过几何计算，否则会把高亮线宽度写成 0
            this._hasLayout = !this._navs.classList.contains("hidden");

            const anchorTargets = Array.from(document.querySelectorAll("[anchor-target]"));
            // 区块导航改为普通页内链接：不再动态设置 aria-controls，改用 href 指向真实区块 id。
            this.items.forEach((item) => {
                const anchor = item.getAttribute("data-anchor");
                const target = anchor && anchorTargets.find((element) => element.getAttribute("anchor-target") === anchor);
                if (!target) return
                if (!target.id) target.id = item.getAttribute("href").slice(1);
                item.setAttribute("href", `#${encodeURIComponent(target.id)}`);
            });

            const participating = this.getParticipatingItems();
            this.active = participating[0] || this.items[0] || null;
            this.active && this.active.classList.add("active");
            // 区块链接不再用 tabindex 限制 Tab 焦点；每个可见链接按 DOM 顺序参与键盘导航。
            const firstParticipating = participating[0];
            this.items.forEach((item) => this.setActiveState(item, item === firstParticipating));
            // 初始化首末状态（updateUnderLine 内部会再跑一次，这里再显式写一遍防止 pos_overflow 首帧 display:none 导致 updateUnderLine 提前 return 时漏写）
            this.updateEdgeClasses();

            this.bindEvents();
            this.measure();
            this.judgeOverflow();
            this.updateUnderLine();
            this.requestFrame();
            this.scheduleLoaded();
        }

        scheduleLoaded() {
            // .blocks-navs:not([loaded]) { opacity: 0 }：等字体/布局稳定后再放行，
            // 避免首帧位置不对时闪一下。
            // 旧实现在每次滚动事件里都起一个 1000ms 定时器（一次滚动几百个），
            // 这里改成整个生命周期只保留一个在飞的定时器
            if (this._loadedTimer) return
            if (this._navs.hasAttribute("loaded")) return
            this._loadedTimer = setTimeout(() => {
                this._loadedTimer = 0;
                if (!this.isConnected) return
                this.judgeOverflow();
                this.updateUnderLine();
                this._navs.setAttribute("loaded", "true");
            }, 1000);
        }

        disconnectedCallback() {
            // 只解绑事件：不要动 pos_show / 占位高度。
            // 位置由 sticky-header-nav-linkage 持有（它按 top 写入值做「变化才写」，
            // 这里擅自清掉会让它的缓存值和真实 DOM 不一致，重连后第一帧不写字导致错位）
            this.unbindEvents();
        }

        // ---------------- 事件 ----------------

        bindEvents() {
            this.container && this.container.addEventListener("click", this._onItemClick);
            this.container && this.container.addEventListener("keydown", this._onKeydown);
            this.prevBtn && this.prevBtn.addEventListener("click", this._onPrev);
            this.nextBtn && this.nextBtn.addEventListener("click", this._onNext);
            this._scroller && this._scroller.addEventListener("scroll", this._onScrollerScroll, { passive: true });

            window.addEventListener("scroll", this._onScroll, { passive: true });
            window.addEventListener("resize", this._onResize);
            window.addEventListener("load", this._onLoad);
            document.addEventListener("calScrollTargetRelayoutDone", this._onRelayout);

            // 自身 / 头部 / 页面尺寸变化（字体加载、断点切换、异步插入内容）后重新测量
            this._headerEl = this._headerEl && this._headerEl.isConnected
                ? this._headerEl
                : document.querySelector(HEADER_SELECTOR);
            this._ro = new ResizeObserver(this._onResize);
            this._ro.observe(this);
            document.body && this._ro.observe(document.body);
            this._headerEl && this._ro.observe(this._headerEl);

            // 头部高度变量写在 body/html 行内样式上：只在变量值真的变化时重新测量
            // （不能直接监听 style：header 自身的 top 写入会让它变成每帧触发）
            let lastSig = readHeaderVarSig();
            this._onHeaderVar = () => {
                const sig = readHeaderVarSig();
                if (sig === lastSig) return
                lastSig = sig;
                this.invalidate();
            };
            this._varObserver = new MutationObserver(this._onHeaderVar);
            this._varObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
            document.body && this._varObserver.observe(document.body, { attributes: true, attributeFilter: ["style"] });

            if (window.Shopify && Shopify.designMode) {
                document.addEventListener("shopify:block:select", this._onBlockSelect);
            }
        }

        unbindEvents() {
            this.container && this.container.removeEventListener("click", this._onItemClick);
            this.container && this.container.removeEventListener("keydown", this._onKeydown);
            this.prevBtn && this.prevBtn.removeEventListener("click", this._onPrev);
            this.nextBtn && this.nextBtn.removeEventListener("click", this._onNext);
            this._scroller && this._scroller.removeEventListener("scroll", this._onScrollerScroll);

            window.removeEventListener("scroll", this._onScroll);
            window.removeEventListener("resize", this._onResize);
            window.removeEventListener("load", this._onLoad);
            document.removeEventListener("calScrollTargetRelayoutDone", this._onRelayout);
            this._ro && this._ro.disconnect();
            this._varObserver && this._varObserver.disconnect();

            if (window.Shopify && Shopify.designMode) {
                document.removeEventListener("shopify:block:select", this._onBlockSelect);
            }
            if (this._raf) cancelAnimationFrame(this._raf);
            this._raf = 0;
        }

        requestFrame() {
            if (this._raf) return
            this._raf = requestAnimationFrame(this._onFrame);
        }

        invalidate() {
            this._dirty = true;
            this.requestFrame();
        }

        // ---------------- 测量（低频：初始化 / resize / 尺寸变化） ----------------

        measure() {
            this._dirty = false;

            // ---- 读阶段：集中读取，中间不写 DOM ----
            const y = window.scrollY || 0;
            const headerH = readHeaderHeight();
            const navH = this.offsetHeight || 0;
            const navsH = this._navs.offsetHeight || 0;

            const anchors = [];
            document.querySelectorAll("[anchor-target]").forEach((el) => {
                const r = el.getBoundingClientRect();
                anchors.push({ anchor: el.getAttribute("anchor-target"), top: r.top + y, bottom: r.bottom + y });
            });
            const mainTop = this._main.getBoundingClientRect().top + y;

            // ---- 写阶段：只在值变化时写 ----
            this._headerH = headerH || this._headerH;
            this._navH = navH;
            this._navsH = navsH;
            this._anchors = anchors;
            this._mainTop = mainTop;
        }

        // ---------------- 滚动帧（只做算术 + 变更写入） ----------------

        onFrame() {
            this._raf = 0;
            if (!this.isConnected) return
            if (this.isStatic()) {
                // 移动端平铺态由 CSS 强制 static，不需要占位高度
                if (this._spacer !== -1) {
                    this._spacer = -1;
                    this._main.style.height = "";
                }
                return
            }
            if (this._dirty) {
                this.measure();
                this.judgeOverflow();
                // 布局重测过一次（resize / 字体加载 / 断点切换），高亮线也要跟着重算
                if (this._hasLayout) this._lineDirty = true;
                // 参与项数组可能因为断点切换（only-pc / only-mb 过滤变化）不同，
                // active 虽未变但它已不再是"显示的第一个/最后一个"，需要重算箭头显隐
                this.updateEdgeClasses();
            }

            const y = window.scrollY || 0;
            const h = this._headerH;
            const n = this._navH; // 隐藏时为 0，与显隐阈值自洽（同旧实现）
            const list = this._anchors;
            const first = list[0];
            const last = list[list.length - 1];
            const type = this.getAttribute("show-type");

            // 占位容器顶到头部区域 => 进入吸附区（是否真正固定由联动模块决定）
            const stuck = this._mainTop - y <= h;
            // pos_overflow：超过第一屏后才显示；pos_sticky：始终可见
            const firstOk = type !== "pos_overflow" || !first || first.bottom - y - h - n < 0;
            // 超过最后一个锚点后取消吸附
            const lastHide = this.hasAttribute("last-hide") && !!last && last.bottom - y - h + n < 0;

            const show = type === "pos_overflow" ? (stuck && !lastHide && firstOk) : true;

            if (show !== this._shown) {
                this._shown = show;
                this._navs.classList.toggle("hidden", !show);
                this._hasLayout = show;  // display:none <-> block，几何量作废
                this._dirty = true; // 显隐切换后布局变化，下一帧重测
                // 刚变可见：高亮线此前是在 display:none 下算的（宽度 0），必须补算，
                // 否则 pos_overflow 出现时第一个锚点没有高亮
                if (show) this._lineDirty = true;
            }
            if (this._lineDirty && this._hasLayout) {
                this._lineDirty = false;
                this.updateUnderLine();
            }
            // 导航被联动模块 fixed 后脱离文档流，用占位容器保留高度，避免下方内容跳动。
            // 取值用 .blocks-navs 的高度，与联动模块写入的值完全一致，避免两边互相覆盖抖动
            const spacer = this._navsH;
            if (spacer !== this._spacer) {
                this._spacer = spacer;
                this._main.style.height = `${spacer}px`;
            }

            if (!this.scrolling) this.syncActiveTab(y, h + n);
        }

        syncActiveTab(y, line) {
            const list = this._anchors;
            if (!list.length) return
            let hit = null;
            for (let i = 0; i < list.length; i++) {
                const a = list[i];
                if (a.top - y < line && a.bottom - y > line + 50) { hit = a; break }
            }
            if (!hit) return
            let tab = this.querySelector(`.navigation-item[data-anchor="${hit.anchor}"]`);
            // 命中的 nav item 如果在当前端是 only-pc / only-mb：在 anchors 中向前回溯最近一个"参与项"的锚点，高亮对应 tab
            if (tab && !this.isItemParticipating(tab)) {
                tab = null;
                for (let j = list.indexOf(hit) - 1; j >= 0; j--) {
                    const fallback = this.querySelector(`.navigation-item[data-anchor="${list[j].anchor}"]`);
                    if (fallback && this.isItemParticipating(fallback)) { tab = fallback; break; }
                }
            }
            if (!tab || tab === this.active) return
            const from = this.activeIndex;
            this.active = tab;
            this.updateUnderLine();
            if (!this.isElementFullyInsideContainer(tab)) {
                this.scrollToElementVisible(tab, from < this.activeIndex);
            }
        }

        // ---------------- 视图 ----------------

        setActiveState(item, on) {
            item.classList.toggle("active", on);
            // 当前区块改用 aria-current 标记，不再设置 aria-selected 和 tabindex。
            if (on) item.setAttribute("aria-current", "location");
            else item.removeAttribute("aria-current");
        }

        updateUnderLine() {
            const lineInner = this.querySelector(".navigation-slideline--inner");
            if (!lineInner || !this.active || !this.container) return

            // display:none 时元素没有布局盒，getBoundingClientRect() 全为 0：
            // 此时写 width 会把高亮线压成 0 宽，而显隐只触发 measure()/judgeOverflow()，
            // 不会再算一次线宽，显示后就一直停在 0 —— 所以跳过几何计算并打标记，
            // 等真正可见（onFrame 里 show 变 true）时补算。
            if (!this._hasLayout) {
                this._lineDirty = true;
            } else {
                this._lineDirty = false;

                const activeRect = this.active.getBoundingClientRect();
                const containerRect = this.container.getBoundingClientRect();
                let width = activeRect.width;
                let left = activeRect.left - containerRect.left;
                if (this.mode !== "nav--button" && this.mode !== "nav--button_rectangle") {
                    const style = window.getComputedStyle(this.active);
                    width -= (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
                    left += parseFloat(style.paddingLeft) || 0;
                }
                const widthPx = `${width}px`;
                const leftPx = `${left}px`;
                // 首次拿到真实宽度（此前为空 / 0）时关掉 transition，
                // 否则导航刚出现时高亮线会从 0 宽度滑开
                const fromEmpty = !lineInner.style.width || parseFloat(lineInner.style.width) === 0;
                if (fromEmpty) lineInner.style.transition = "none";
                if (lineInner.style.width !== widthPx) lineInner.style.width = widthPx;
                if (lineInner.style.left !== leftPx) lineInner.style.left = leftPx;
                if (fromEmpty) {
                    void lineInner.offsetWidth; // 强制落地后再恢复过渡
                    lineInner.style.transition = "";
                }
            }

            const participating = this.getParticipatingItems();
            this.activeIndex = Array.prototype.indexOf.call(this.items, this.active);
            const prev = this.querySelector(".navigation-item.active");
            if (prev === this.active) {
                // 即使 active 没变化，也可能因为 resize 切换断点让"显示的首/末项"变了（例如第一项原来是 only-mb → 切 PC 后不算），所以也要更新首末 class
                this.updateEdgeClasses();
                return;
            }
            prev && this.setActiveState(prev, false);
            this.setActiveState(this.active, true);
            this.updateEdgeClasses();
        }

        updateEdgeClasses() {
            const participating = this.getParticipatingItems();
            const firstParticipating = participating[0];
            const lastParticipating = participating[participating.length - 1];
            // is-first / is-last —— 只按当前断点实际显示的参与项来判断，
            // 用来控制左/右箭头的显隐（navigation.liquid L124: display:none !important）
            this.classList.toggle("is-first", !!(firstParticipating && this.active === firstParticipating));
            this.classList.toggle("is-last", !!(lastParticipating && this.active === lastParticipating));
        }

        syncScrollEdge() {
            if (!this._scroller) return
            // 滚动首末态 → 独立 class is-scroll-start / is-scroll-end，
            // 和 active 首末态 is-first / is-last 解耦：滚动位置不再覆盖箭头的显示/隐藏
            this.classList.toggle("is-scroll-start", this.isScrolledToLeft(this._scroller));
            this.classList.toggle("is-scroll-end", this.isScrolledToRight(this._scroller));
        }

        judgeOverflow() {
            if (!this._scroller) return false
            const innerContainer = this.querySelector(".navigation-inner");
            if (!innerContainer) return false

            const isOverflow = this._scroller.scrollWidth > this._scroller.clientWidth;
            this.overflow = isOverflow;
            innerContainer.classList.toggle("navigation-inner--overflow", isOverflow);
            // 所有 item 完全放得下时隐藏左右切换按钮
            this.prevBtn && this.prevBtn.classList.toggle("hidden", !isOverflow);
            this.nextBtn && this.nextBtn.classList.toggle("hidden", !isOverflow);
            return isOverflow;
        }

        // ---------------- 交互 ----------------

        handleTabClick(e) {
            const item = e.target.closest && e.target.closest(".navigation-item");
            // 理论上 only-mb 在 PC / only-pc 在 MB 是 display:none，不会被点到；这里加一层兜底避免跨断点/自定义样式时走乱逻辑
            if (!item || !this.isItemParticipating(item) || !this.getAnchorTarget(item)) return
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || (e.button !== undefined && e.button !== 0)) return
            e.preventDefault();
            const from = this.activeIndex;
            this.active = item;
            this.updateUnderLine();
            if (!this.isElementFullyInsideContainer(item)) {
                this.scrollToElementVisible(item, from < this.activeIndex);
            }
            if (this.scrolling) return
            this.scrolling = true;
            this.scrollToAnchor(item);
        }

        handleKeydown(e) {
            const item = e.target.closest && e.target.closest(".navigation-item");
            if (!item) return
            if (e.defaultPrevented || e.target !== item) return
            // 不再由 JS 处理 Enter/空格点击；链接原生支持 Enter，方向键只移动焦点，不触发跳转。
            // 方向键 / Home / End：只在「参与项」数组内部循环跳，跨断点永远不会跳到 only-mb / only-pc
            const participating = this.getParticipatingItems();
            if (!participating.length) return
            const idx = participating.indexOf(item);
            // 如果焦点落在不参与项上（理论上不会发生），就回退到当前 active 参与项的位置
            const safeIdx = idx >= 0 ? idx : Math.max(0, participating.indexOf(this.active));
            const go = (i) => {
                const target = participating[i];
                if (target) {
                    target.focus({ preventScroll: true });
                    if (!this.isElementFullyInsideContainer(target)) this.scrollToElementVisible(target, i > safeIdx);
                }
            };
            const total = participating.length;
            if (e.key === "ArrowRight") { e.preventDefault(); go((safeIdx + 1) % total); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); go((safeIdx - 1 + total) % total); }
            else if (e.key === "Home") { e.preventDefault(); go(0); }
            else if (e.key === "End") { e.preventDefault(); go(total - 1); }
        }

        getAnchorTarget(item) {
            const href = item.getAttribute("href");
            return href && document.getElementById(decodeURIComponent(href.slice(1)));
        }

        scrollToAnchor(target) {
            const anchorEl = this.getAnchorTarget(target);
            if (!anchorEl) { this.scrolling = false; return }
            const docTop = anchorEl.getBoundingClientRect().top + (window.scrollY || 0);
            const navH = this.isStatic() ? 0 : this._navH;
            const top = docTop - this._headerH + navH;
            setTimeout(() => this.smoothScrollTo(top), 20);
        }

        smoothScrollTo(targetPosition) {
            window.scrollTo({ top: targetPosition - 50, behavior: "smooth" });
            const done = () => { this.scrolling = false };
            if ("onscrollend" in window) {
                window.addEventListener("scrollend", done, { once: true });
            } else {
                setTimeout(done, 500);
            }
        }

        scrollToElementVisible(element, next) {
            if (!this.overflow || !this._scroller) return
            const elementRect = element.getBoundingClientRect();
            const containerRect = this._scroller.getBoundingClientRect();
            const scrollLeft = next
                ? this._scroller.scrollLeft - containerRect.right + elementRect.right
                : this._scroller.scrollLeft + elementRect.x - containerRect.x;
            this._scroller.scrollTo({ left: scrollLeft, behavior: "smooth" });
        }

        slideTo(num) {
            // 左/右切换按钮：边界与目标都只在「参与项」内部取，绕开 only-pc / only-mb
            const participating = this.getParticipatingItems();
            if (!participating.length) return
            let targetIndex = num;
            const total = participating.length;
            // 越界循环：向前越界到最后一个，向后越界到第一个
            if (num < 0) targetIndex = total - 1;
            if (num > total - 1) targetIndex = 0;
            const target = participating[targetIndex];
            target && target.click();
        }

        slideNext() {
            const participating = this.getParticipatingItems();
            const current = participating.indexOf(this.active);
            this.slideTo(current >= 0 ? current + 1 : 0);
        }

        slidePrev() {
            const participating = this.getParticipatingItems();
            const current = participating.indexOf(this.active);
            this.slideTo(current >= 0 ? current - 1 : -1);
        }

        isScrolledToLeft(element) { return Math.abs(element.scrollLeft) < 0.1; }
        isScrolledToRight(element) { return Math.abs(element.scrollWidth - element.clientWidth - element.scrollLeft) < 1; }

        isElementFullyInsideContainer(element) {
            if (!this._scroller) return true
            const elementRect = element.getBoundingClientRect();
            const containerRect = this._scroller.getBoundingClientRect();
            return elementRect.left >= containerRect.left && elementRect.right <= containerRect.right;
        }

        handleBlockSelect(event) {
            const blockElement = event.target;
            const navsElement = blockElement.closest("jky-navigation");
            const navItem = blockElement.querySelector(".navigation-item");
            const anchor = navItem && navItem.getAttribute("data-anchor");
            if (!anchor || !navsElement) return
            if (!document.querySelector(`[anchor-target="${anchor}"]`)) {
                pushErrorMessage(`锚点【${anchor}】没有匹配合适的板块，请核对锚点配置的是否正确`);
                return;
            }
            // Shopify 后台点选 block：如果这个 nav-item 在当前断点属于 only-pc / only-mb，
            // 就把点击重定向到第一个参与项（否则 active 会落到 display:none 的 tab 上，前台看起来高亮丢了）
            if (!navsElement.isItemParticipating(navItem)) {
                const fallback = navsElement.getParticipatingItems()[0];
                fallback && fallback.click();
                return;
            }
            navItem.click();
        }

        isDesktopBreakpoint() {
            return window.innerWidth >= 1024;
        }

        isItemParticipating(item) {
            if (!item) return false;
            const desktop = this.isDesktopBreakpoint();
            if (desktop && item.classList.contains("only-mb")) return false;
            if (!desktop && item.classList.contains("only-pc")) return false;
            return true;
        }

        getParticipatingItems() {
            const all = Array.prototype.slice.call(this.items || []);
            return all.filter((it) => this.isItemParticipating(it));
        }

        isStatic() {
            return this.mode === "nav--button_line" && window.innerWidth < 1024;
        }
    }
    customElements.define('jky-navigation', JkyNavigation);
}