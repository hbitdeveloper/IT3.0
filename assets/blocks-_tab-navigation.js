if (!customElements.get('jky-v-tabs-navigation')) {
  class JkyVTabsNavigation extends HTMLElement {
    constructor() {
      super();
      this.activeTabIndex = 0;
      this.needWatchNavScroll = false;
      // 防止 connectedCallback/外部重新挂载时重复绑定事件
      this.eventsInited = false;
      // 防止默认选中逻辑在多个时机被重复触发（只需要一次）
      this.initialSynced = false;
      // 是否需要吸顶Header导航栏
      this.needStickyHeader = this.getAttribute('data-sticky-header') === 'true';
    }
    connectedCallback() {
      this.tabNavUl = this.querySelector('.tabs-nav-ul');
      this.tabNavItems = this.tabNavUl.querySelectorAll('.navigation-item');
      this.tabNavIndicator = this.tabNavUl.querySelector('.tab-nav-indicator');

      if (!this.tabNavItems.length) return;

      this.initDOM();

      // 需要吸顶Header导航栏，才执行
      this.needStickyHeader && this.watchFixedNav();

      // 等待下一帧确保布局更新，再启用交互
      requestAnimationFrame(() => {
        this.initEvents();

        // 不在Tabs Sections中，默认点击第一个tab
        const inTabsSections = this.closest('.blocks-tabs-sections')?.querySelector('jky-v-tabs-content');
        if (!inTabsSections) {
          // 不依赖“模拟 click”来驱动初始化（click 监听器可能尚未就绪/被异常中断）
          this.syncInitialTab();
        }
      });
    }
    disconnectedCallback() {
      this.updateIndicator && window.removeEventListener('resize', this.updateIndicator);
      this.updateNavScroll && this.tabNavUl.removeEventListener('scroll', this.updateNavScroll);
      this.updateTabNavTop && window.removeEventListener('scroll', this.updateTabNavTop);
      this.updateTabNavTop && window.removeEventListener('resize', this.updateTabNavTop);
      if (this.watchFixedNav) {
        window.removeEventListener('scroll', this.watchFixedNav);
        window.removeEventListener('resize', this.watchFixedNav);
      }
      this.parentResizeObserver && this.parentResizeObserver.disconnect();
      this.selfResizeObserver && this.selfResizeObserver.disconnect();
    }
    initDOM() {
      const items = Array.from(this.tabNavItems);
      const hash = window.location.hash.slice(1) || new URLSearchParams(location.search).get('hash');
      const selectorHash = window.CSS && typeof window.CSS.escape === 'function' ? window.CSS.escape(hash) : hash;

      let activeItem = null;
      if (hash) {
        activeItem = this.tabNavUl.querySelector(`.navigation-item[anchor-target="${selectorHash}"]`);
      }
      if (!activeItem) {
        activeItem = this.tabNavUl.querySelector('.navigation-item.active') || items[0];
      }

      const index = items.indexOf(activeItem);
      this.tabNavItems.forEach((it) => it.classList.remove('active'));
      activeItem?.classList?.add('active');
      this.activeTabIndex = index >= 0 ? index : 0;
      this.tabNavUl.classList.remove('invisible');

      this.checkNavScroll();

      // 更新 tab indicator
      this.updateTabIndicator();
    }
    syncInitialTab() {
      if (this.initialSynced) return;
      this.initialSynced = true;

      const items = Array.from(this.tabNavItems);
      // 优先尊重已有的 active（编辑器/配置可能已经指定），否则回退到第一个
      const activeItem = this.tabNavUl.querySelector('.navigation-item.active') || items[0];
      if (!activeItem) return;
      const index = items.indexOf(activeItem);
      if (index < 0) return;

      // 若存在 hash，且当前激活项就是 hash 对应项，则启用横向平滑滚动将其滚入可视区域
      const hash = window.location.hash.slice(1) || new URLSearchParams(location.search).get('hash');
      const anchorTarget = activeItem.getAttribute('anchor-target');
      const shouldSmoothScroll = !!hash && hash === anchorTarget;
      this.applyActiveTab(activeItem, index, { emit: true, smoothScroll: shouldSmoothScroll });
    }
    applyActiveTab(item, index, options = {}) {
      const { emit = true, smoothScroll = true } = options;
      const isActive = item.classList.contains('active');
      this.tabNavItems.forEach((item) => item.classList.remove('active'));
      item.classList.add('active');

      this.activeTabIndex = index;

      // 只有在具备能力时再做平滑滚动（避免全局函数缺失导致报错中断）
      if (smoothScroll && this.needWatchNavScroll && typeof scrollContentXSmoothly === 'function') {
        scrollContentXSmoothly(item, this.tabNavUl);
      }

      this.updateTabIndicator();

      // 初始化与点击都复用同一套分发逻辑，保证内容更新一致
      if (emit) {
        const fromUser = !!(event && event.isTrusted);
        this.dispatchChildComponentEvent({ item, index, isActive, fromUser });
      }

      return { isActive };
    }
    initEvents() {
      if (this.eventsInited) return;
      this.eventsInited = true;

      // 兜底：确保 debounce 不存在时也不会中断整个组件初始化流程
      const debounceFn =
        typeof debounce === 'function'
          ? debounce
          : (fn, wait = 100) => {
              let t = null;
              return (...args) => {
                clearTimeout(t);
                t = setTimeout(() => fn.apply(this, args), wait);
              };
            };

      const ResizeObserverCtor = window.ResizeObserver;

      // 注册 click 事件
      this.tabNavItems.forEach((item, index) => {
        item.addEventListener('click', () => {
          const { isActive } = this.applyActiveTab(item, index, { emit: true, smoothScroll: true });

          const currentText = item.textContent.trim();
          const siblingDiv = this.parentElement.querySelector('div:not(.jky-v-tabs-navigation)');
          const gaEventName = this.getAttribute('data-ga-event-name');

          let siblingText = '';
          if (siblingDiv) {
            const isLargeScreen = window.innerWidth > 1024;

            if (isLargeScreen) {
              const lgBlockElement = siblingDiv.querySelector('.lg\\:block');
              const lgHiddenElement = siblingDiv.querySelector('.lg\\:hidden');
              siblingText = lgBlockElement
                ? lgBlockElement.textContent.trim()
                : lgHiddenElement
                ? lgHiddenElement.textContent.trim()
                : siblingDiv.textContent.trim();
            } else {
              const lgHiddenElement = siblingDiv.querySelector('.lg\\:hidden');
              const lgBlockElement = siblingDiv.querySelector('.lg\\:block');
              siblingText = lgHiddenElement
                ? lgHiddenElement.textContent.trim()
                : lgBlockElement
                ? lgBlockElement.textContent.trim()
                : siblingDiv.textContent.trim();
            }
          }

          if (this.getAttribute('data-level') === '1') {
            gaPushDataLayer(gaEventName || 'vtab_user_click', {
              module: siblingText,
              position: index + 1,
              button_name: currentText,
            });
          } else {
            const level1Nav = this.parentElement.querySelector('jky-v-tabs-navigation[data-level="1"]');
            const level1ActiveItem = level1Nav?.querySelector('.navigation-item.active') || level1Nav?.querySelector('.navigation-item');
            gaPushDataLayer(gaEventName || '5.0_products_collection_user_clicks', {
              module: siblingText,
              position: level1ActiveItem?.textContent?.trim() || '',
              button_name: currentText,
            });
          }

          // 更新 hash
          this.updateHash();
        });
      });

      this.querySelector('.tab-nav-prev')?.addEventListener('click', () => this.slidePrev());
      this.querySelector('.tab-nav-next')?.addEventListener('click', () => this.slideNext());

      // 监听 nav 滚动事件
      this.watchNavScroll = this.watchNavScroll.bind(this);
      this.updateNavScroll = debounceFn(this.watchNavScroll, 100);
      if (this.needWatchNavScroll) {
        this.tabNavUl.addEventListener('scroll', this.updateNavScroll);
      }

      // 监听 scroll 事件
      if (this.needStickyHeader) {
        this.watchFixedNav = this.watchFixedNav.bind(this);
        // this.updateTabNavTop = debounceFn(this.watchFixedNav, 100);
        window.addEventListener('scroll', this.watchFixedNav);
        window.addEventListener('resize', this.watchFixedNav);
      }

      // 监听 resize 事件，更新 tab nav indicator
      this.updateTabIndicator = this.updateTabIndicator.bind(this);
      // this.updateIndicator = debounceFn(this.updateTabIndicator, 100);
      window.addEventListener('resize', this.updateTabIndicator);

      // 自身尺寸变化监听 (解决二级导航初始隐藏后显示无法滚动的问题)
      // 防抖避免 Tab 切换时字重变化导致的短暂布局波动误判溢出
      if (ResizeObserverCtor) {
        this.selfResizeObserver = new ResizeObserverCtor(
          debounceFn(() => {
            this.checkNavScroll();
          }, 50)
        );
        this.selfResizeObserver.observe(this.tabNavUl);
      }

      // 监听一级导航 resize
      if (this.getAttribute('data-level') === '2') {
        const bindHandle = this.getAttribute('data-bind-handle');
        if (bindHandle) {
          // 通过 bindHandle 找到对应的一级导航 Item，再找到其父级 Navigation
          // 这里假设 Item 有 data-handle 属性，且唯一性由 v-tabs-sections 保证
          // 为了更严谨，可以限定在同一个 blocks-tabs-sections 内查找，但 Navigation 无法直接方便地 access parent scope without traversal
          // 简单起见，先全局查找匹配 handle 的 item
          const parentItem = document.querySelector(`.navigation-item[data-handle="${bindHandle}"]`);
          const parentNav = parentItem ? parentItem.closest('jky-v-tabs-navigation') : null;

          if (parentNav && ResizeObserverCtor) {
            this.parentResizeObserver = new ResizeObserverCtor(
              debounceFn(() => {
                this.watchFixedNav();
              }, 100)
            );
            this.parentResizeObserver.observe(parentNav);
          }
        }
      }
    }
    // 检查容器滚动状态
    checkNavScroll() {
      // 检查容器 实际渲染宽度，更新容器对齐样式
      if (this.tabNavUl.scrollWidth > this.tabNavUl.offsetWidth) {
        this.needWatchNavScroll = true;
        this.tabNavUl.style.justifyContent = 'flex-start';
        this.tabNavUl.classList.add('lg:px-10');

        if (this.updateNavScroll) {
          this.tabNavUl.addEventListener('scroll', this.updateNavScroll);
          this.watchNavScroll();
        }
      } else {
        this.needWatchNavScroll = false;
        this.tabNavUl.style.justifyContent = '';
        this.tabNavUl.classList.remove('lg:px-10');
        this.querySelector('.tab-nav-prev')?.classList.add('opacity-0', 'invisible');
        this.querySelector('.tab-nav-next')?.classList.add('opacity-0', 'invisible');

        if (this.updateNavScroll) {
          this.tabNavUl.removeEventListener('scroll', this.updateNavScroll);
        }
      }
    }
    // 更新导航滚动状态
    watchNavScroll(e) {
      const scrollLeft = this.tabNavUl.scrollLeft;
      const scrollWidth = this.tabNavUl.scrollWidth;
      const offsetWidth = this.tabNavUl.offsetWidth;

      const prevBtn = this.querySelector('.tab-nav-prev');
      const nextBtn = this.querySelector('.tab-nav-next');

      // 如果滚动到最右侧，隐藏右侧滚动按钮
      if (scrollLeft === 0) {
        prevBtn?.classList.add('opacity-0', 'invisible');
        nextBtn?.classList.remove('opacity-0', 'invisible');
      }
      // 如果滚动到最右侧，隐藏右侧滚动按钮
      else if (scrollLeft + offsetWidth >= scrollWidth - 1) {
        prevBtn?.classList.remove('opacity-0', 'invisible');
        nextBtn?.classList.add('opacity-0', 'invisible');
      } else {
        prevBtn?.classList.remove('opacity-0', 'invisible');
        nextBtn?.classList.remove('opacity-0', 'invisible');
      }
    }
    // 更新 indicator 位置
    updateTabIndicator() {
      const activeTab = this.tabNavUl.querySelector('.navigation-item.active');
      // active 可能在极端时序下暂未就绪（例如外部还在切换 hidden/display）
      if (!activeTab || !this.tabNavIndicator) return;
      // 更新 tab indicator
      this.tabNavIndicator.style.width = activeTab.offsetWidth + 'px';
      this.tabNavIndicator.style.left = activeTab.offsetLeft + 'px';
    }
    // 更新 hash
    updateHash() {
      const activeTab = this.tabNavUl.querySelector('.navigation-item.active');
      if (!activeTab) return;

      const hash = window.location.hash.slice(1) || new URLSearchParams(location.search).get('hash');
      const anchorTarget = activeTab.getAttribute('anchor-target');
      if (hash && anchorTarget && hash !== anchorTarget) {
        window.location.hash = anchorTarget;
      }
    }
    slidePrev() {
      const index = Math.max(0, this.activeTabIndex - 1);
      this.slideTo(index);
    }
    slideNext() {
      const index = Math.min(this.activeTabIndex + 1, this.tabNavItems.length - 1);
      this.slideTo(index);
    }
    slideTo(index) {
      this.activeTabIndex = index;
      this.tabNavItems[index].click();
    }
    getHeaderHeight() {
      // 旧逻辑仅凭行内 style.top 判断：非吸附时 style.top 为空 → parseFloat→0（不小于 0）
      // → 误判为「头部仍吸附」，于是给 tab 导航多加了整段 header 高度，吸顶位置偏低（定位不准）。
      const headerEl = document.querySelector('.jky-header') || document.querySelector('header-v5');
      let headerOffset = 0;
      if (headerEl) {
        const pos = getComputedStyle(headerEl).position;
        // 只有头部真正吸附（sticky/fixed）时才需要为它让位
        if (pos === 'sticky' || pos === 'fixed') {
          // style.top<0 表示头部已被上推隐藏，此时 tab 导航可贴到视口顶部
          const headerTop = parseFloat(headerEl.style.top) || 0;
          if (headerTop >= 0) {
            headerOffset = parseFloat(getComputedStyle(document.body).getPropertyValue('--jky-header-h')) || 0;
          }
        }
      }

      return headerOffset;
    }
    watchFixedNav() {
      const fixedNav = document.querySelector('.blocks-navs.pos_show');
      let baseTop = this.getHeaderHeight() - 1;
      if (fixedNav) {
        baseTop += fixedNav.offsetHeight;
      }

      let top = baseTop;

      // 处理二级导航吸顶逻辑
      if (this.getAttribute('data-level') === '2') {
        const bindHandle = this.getAttribute('data-bind-handle');
        if (bindHandle) {
          // 查找对应的一级导航
          const parentItem = document.querySelector(`.navigation-item[data-handle="${bindHandle}"]`);
          const parentNav = parentItem ? parentItem.closest('jky-v-tabs-navigation') : null;

          if (parentNav && parentNav.getAttribute('data-sticky-header') === 'true') {
            // 确保获取一级导航实时的 top 值
            const parentTop = parseFloat(window.getComputedStyle(parentNav).top) || baseTop;
            top = parentTop + parentNav.offsetHeight;
          }
        }
      }

      this.style.top = `${top}px`;
    }
    // 事件分发
    dispatchChildComponentEvent({ item, index, isActive, fromUser }) {
      try {
        const parentComponent = this.closest('.blocks-tabs-sections');
        if (parentComponent) {
          const jkyVTabsContent = parentComponent.querySelector('jky-v-tabs-content');
          if (jkyVTabsContent && typeof jkyVTabsContent.handleChildAction === 'function') {
            jkyVTabsContent.handleChildAction({ item, index, isActive, fromUser: !!fromUser });
          }
        }
      } catch (error) {
        console.error('事件分发失败:', error);
      }
    }
  }
  customElements.define('jky-v-tabs-navigation', JkyVTabsNavigation);
}
