if (!customElements.get('v5-app-pdp-tiered-discount')) {
  customElements.define('v5-app-pdp-tiered-discount', class V5AppPdpTieredDiscount extends HTMLElement {
    constructor() {
      super();
      this.toggleExpanded = this.toggleExpanded.bind(this);
      this.handleCopy = this.handleCopy.bind(this);
      this.handleHeightTransitionEnd = this.handleHeightTransitionEnd.bind(this);
      this.tickCountdown = this.tickCountdown.bind(this);
      this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
      this.waitForStart = this.waitForStart.bind(this);
      this.variantChangeHandler = this.variantChangeHandler.bind(this);
      this.copyResetTimer = null;
      this.heightAnimationTimer = null;
      this.isAnimating = false;
      this.countdownTimer = null;
      this.startWaitTimer = null;
      this.countdownBaseNowMs = null;
      this.countdownStartedAtMs = null;
      this.beginTimeMs = null;
      this.endTimeMs = null;
      this.activeCopyButton = null;
      this.isHidden = false;
      this.timeHidden = false;
      this.maxShow = 4;
      this.filterType = 'include';
      this.items = [];
      this.hiddenItems = [];
      this.hasApplicable = true;
    }

    connectedCallback() {
      this.discountList = this.querySelector('[data-tiered-discount-list]');
      this.toggleButton = this.querySelector('[data-tiered-toggle]');
      this.toggleIcon = this.querySelector('[data-tiered-toggle-icon]');
      this.copyButtons = Array.from(this.querySelectorAll('[data-tiered-copy-button]'));

      this.copySuccessText = this.getAttribute('data-copy-success-text') || 'Coupon code copied!';
      this.copyFailedText = this.getAttribute('data-copy-failed-text') || 'Failed to copy. Please try again.';

      this.maxShow = Number(this.dataset.maxShow) || 4;
      this.filterType = this.dataset.variantFilterType || 'include';
      this.items = Array.from(this.querySelectorAll('[data-tiered-item]'));
      // 初始尊重 Liquid 隐藏态（配置了活动时间时服务端先隐藏，待时间校验通过再展示）
      this.timeHidden = !!(this.parentElement && this.parentElement.hasAttribute('hidden'));
      // 先按变体筛选并计算折叠项，再初始化列表动画（依赖 hiddenItems）
      this.applyVariantFilter(this.getCurrentVariantId());

      this.setupListAnimation();
      this.toggleButton?.addEventListener('click', this.toggleExpanded);
      this.copyButtons.forEach((button) => {
        button.addEventListener('click', this.handleCopy);
      });

      document.addEventListener('visibilitychange', this.handleVisibilityChange);

      if (document.querySelector('variant-fields')) {
        document.addEventListener('variantChangeEvent', this.variantChangeHandler);
      }

      this.initCountdown();
    }

    disconnectedCallback() {
      this.toggleButton?.removeEventListener('click', this.toggleExpanded);
      this.discountList?.removeEventListener('transitionend', this.handleHeightTransitionEnd);
      this.copyButtons?.forEach((button) => {
        button.removeEventListener('click', this.handleCopy);
      });
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      document.removeEventListener('variantChangeEvent', this.variantChangeHandler);

      if (this.copyResetTimer) {
        window.clearTimeout(this.copyResetTimer);
        this.copyResetTimer = null;
      }

      if (this.heightAnimationTimer) {
        window.clearTimeout(this.heightAnimationTimer);
        this.heightAnimationTimer = null;
      }

      this.stopCountdown();
      this.stopStartWait();
      this.activeCopyButton = null;
    }

    toggleExpanded() {
      // 基于适用券总数是否超出 maxShow，而非当前 hiddenItems 长度（展开态时 hiddenItems 为空）
      const applicableCount = this.items.filter((li) => li.dataset.filteredOut !== 'true').length;
      const hasHiddenItems = applicableCount > this.maxShow;
      if (!this.discountList || !hasHiddenItems || this.isAnimating) return;

      const nextExpanded = this.dataset.expanded !== 'true';
      const startHeight = this.discountList.getBoundingClientRect().height;

      this.dataset.expanded = String(nextExpanded);
      this.toggleButton?.setAttribute('aria-expanded', String(nextExpanded));
      this.toggleButton?.setAttribute('aria-label', nextExpanded ? 'Hide discount codes' : 'Show all discount codes');
      this.toggleIcon?.classList.toggle('rotate-180', nextExpanded);

      this.isAnimating = true;
      this.discountList.style.height = `${startHeight}px`;

      if (nextExpanded) {
        this.showHiddenItems();
      }

      const targetHeight = nextExpanded ? this.getExpandedHeight() : this.getCollapsedHeight();

      if (!nextExpanded) {
        requestAnimationFrame(() => {
          this.discountList.style.height = `${targetHeight}px`;
        });
      } else {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            this.discountList.style.height = `${targetHeight}px`;
          });
        });
      }

      if (this.heightAnimationTimer) {
        window.clearTimeout(this.heightAnimationTimer);
      }

      this.heightAnimationTimer = window.setTimeout(() => {
        this.finishHeightAnimation(nextExpanded);
      }, 360);
    }

    setupListAnimation() {
      if (!this.discountList) return;

      // 始终设置过渡与裁剪，避免初始无折叠项（或切换变体后才出现折叠项）时
      // 展开/收起动画失效；fold 的显隐由 hiddenItems 控制
      this.discountList.style.overflow = 'hidden';
      this.discountList.style.transition = 'height 320ms cubic-bezier(0.22, 1, 0.36, 1)';
      this.discountList.addEventListener('transitionend', this.handleHeightTransitionEnd);
      this.hideHiddenItems();
    }

    handleHeightTransitionEnd(event) {
      if (event.target !== this.discountList || event.propertyName !== 'height') return;
      this.finishHeightAnimation(this.dataset.expanded === 'true');
    }

    finishHeightAnimation(isExpanded) {
      if (!this.discountList || !this.isAnimating) return;

      if (!isExpanded) {
        this.hideHiddenItems();
        this.discountList.style.height = '';
      } else {
        this.discountList.style.height = 'auto';
      }

      if (this.heightAnimationTimer) {
        window.clearTimeout(this.heightAnimationTimer);
        this.heightAnimationTimer = null;
      }

      this.isAnimating = false;
    }

    showHiddenItems() {
      this.hiddenItems.forEach((item) => {
        item.hidden = false;
        item.classList.remove('hidden');
      });
    }

    hideHiddenItems() {
      this.hiddenItems.forEach((item) => {
        item.hidden = true;
        item.classList.add('hidden');
      });
    }

    getExpandedHeight() {
      return this.discountList?.scrollHeight || 0;
    }

    getCollapsedHeight() {
      if (!this.discountList) return 0;
      // 从适用券中找第 maxShow 个可见项作为截断点（不依赖 hiddenItems，因展开态时为空）
      const applicableItems = this.items.filter((li) => li.dataset.filteredOut !== 'true');
      const lastVisibleItem = applicableItems[this.maxShow - 1];

      if (!lastVisibleItem) {
        return this.discountList.scrollHeight;
      }

      const listRect = this.discountList.getBoundingClientRect();
      const visibleRect = lastVisibleItem.getBoundingClientRect();

      return Math.max(0, visibleRect.bottom - listRect.top);
    }

    // 解析配置的活动时间字符串（YYYY/MM/DD hh:mm:ss）
    parseConfigTime(str, offsetMs = 0) {
      if (!str) return null;
      const ms = new Date(String(str).trim().replace(/-/g, '/').replace('T', ' ')).getTime();
      return Number.isNaN(ms) ? null : ms + offsetMs;
    }

    // 获取服务端时间，并返回配置时间字符串需要补偿的偏移
    async getServerTime() {
      let data = null;

      if (window.JKY_getServerTime) {
        ({ data } = await window.JKY_getServerTime());
      } else {
        const url = `${window.pageInfo?.api || ''}/osconsumerapi/v1/com/get-server-time?shopify_shop_id=${window.pageInfo?.shopId || ''}&cr=${window.pageInfo?.cr || ''}`;
        const response = await fetch(url, { method: 'GET', cache: 'no-cache' });
        ({ data } = await response.json());
      }

      const ms = Number(data?.time);
      const serverDatetimeMs = this.parseConfigTime(data?.datetime);

      if (Number.isFinite(ms) && ms > 0) {
        const now = ms > 1e12 ? ms : ms * 1000;
        return {
          now,
          offsetMs: serverDatetimeMs == null ? 0 : now - serverDatetimeMs,
        };
      }

      if (serverDatetimeMs != null) {
        return {
          now: serverDatetimeMs,
          offsetMs: 0,
        };
      }

      throw new Error('Invalid server time');
    }

    // 基于服务端接口时间校验活动有效期并启动倒计时
    // 仅当 Liquid 标记 data-server-time-check="true"（配置了活动时间且非主题编辑器）时执行
    async initCountdown() {
      if (this.dataset.serverTimeCheck !== 'true') return;

      let beginTime = this.parseConfigTime(this.dataset.beginTime);
      let endTime = this.parseConfigTime(this.dataset.endTime);

      // 未配置活动时间，直接展示
      if (beginTime == null && endTime == null) {
        this.showBlock();
        return;
      }

      let serverNow = Date.now();
      try {
        const { now, offsetMs = 0 } = await this.getServerTime();
        serverNow = now;
        beginTime = this.parseConfigTime(this.dataset.beginTime, offsetMs);
        endTime = this.parseConfigTime(this.dataset.endTime, offsetMs);
      } catch (err) {
        // 服务端时间获取失败时，降级为本地时间判断
      }

      if (!this.isConnected) return;

      this.beginTimeMs = beginTime;
      this.endTimeMs = endTime;
      this.countdownBaseNowMs = serverNow;
      this.countdownStartedAtMs = Date.now();

      if (endTime != null && serverNow >= endTime) {
        this.hideBlock();
        return;
      }

      if (beginTime != null && serverNow < beginTime) {
        this.waitForStart();
        return;
      }

      this.showBlock();
      this.startCountdown(serverNow);
    }

    handleVisibilityChange() {
      // 标签页重新激活时立即校准倒计时（后台定时器可能被节流）
      if (document.visibilityState === 'visible') {
        if (this.isHidden && this.beginTimeMs != null) {
          this.waitForStart();
          return;
        }

        if (this.endTimeMs != null && !this.isHidden) {
          this.tickCountdown();
        }
      }
    }

    stopCountdown() {
      if (this.countdownTimer) {
        window.clearTimeout(this.countdownTimer);
        this.countdownTimer = null;
      }
    }

    stopStartWait() {
      if (this.startWaitTimer) {
        window.clearTimeout(this.startWaitTimer);
        this.startWaitTimer = null;
      }
    }

    getCurrentServerNow() {
      return (this.countdownBaseNowMs || Date.now()) + Math.max(0, Date.now() - (this.countdownStartedAtMs || Date.now()));
    }

    startCountdown(serverNow) {
      this.countdownBaseNowMs = serverNow;
      this.countdownStartedAtMs = Date.now();

      if (this.endTimeMs != null) {
        this.tickCountdown();
      }
    }

    waitForStart() {
      if (!this.isConnected || this.beginTimeMs == null) return;

      this.stopStartWait();

      const serverNow = this.getCurrentServerNow();
      const leftMs = this.beginTimeMs - serverNow;

      if (leftMs <= 0) {
        this.showBlock();
        this.startCountdown(serverNow);
        return;
      }

      this.hideBlock();

      // 距开始超过 30s 时用粗粒度单次唤醒（提前 30s），最后 30s 内每秒轮询。
      // 不用一次长定时器等到底：后台标签/省电模式会节流或暂停长定时器，
      // 导致到达开始时间后 DOM 无法自动展示；每次唤醒都重新校准服务端时间，无累积误差。
      const delay = leftMs > 30000 ? Math.min(leftMs - 30000, 2147483647) : Math.min(leftMs, 1000);
      this.startWaitTimer = window.setTimeout(this.waitForStart, delay);
    }

    tickCountdown() {
      if (this.endTimeMs == null || !this.isConnected) return;
      this.stopCountdown();

      const currentServerNow = this.getCurrentServerNow();
      const leftMs = this.endTimeMs - currentServerNow;

      // 倒计时结束，隐藏整个版块
      if (leftMs <= 0) {
        this.hideBlock();
        return;
      }

      const totalSeconds = Math.floor(leftMs / 1000);
      const units = {
        days: Math.floor(totalSeconds / 86400),
        hours: Math.floor(totalSeconds / 3600) % 24,
        mins: Math.floor(totalSeconds / 60) % 60,
        secs: totalSeconds % 60,
      };

      Object.entries(units).forEach(([key, value]) => {
        const el = this.querySelector(`[data-countdown-${key}]`);
        if (el) el.textContent = String(value).padStart(2, '0');
      });

      this.countdownTimer = window.setTimeout(this.tickCountdown, 1000);
    }

    // 根据服务端时间校验结果更新时间维度可见性
    showBlock() {
      this.timeHidden = false;
      this.isHidden = false;
      this.renderVisibility();
    }

    hideBlock() {
      this.stopCountdown();
      this.timeHidden = true;
      this.isHidden = true;
      this.renderVisibility();
    }

    // 综合「时间有效性」与「变体适用」决定整个版块是否展示
    renderVisibility() {
      const wrapper = this.parentElement;
      if (!wrapper) return;
      if (this.timeHidden || !this.hasApplicable) {
        wrapper.setAttribute('hidden', '');
        wrapper.style.display = 'none';
      } else {
        wrapper.removeAttribute('hidden');
        wrapper.style.removeProperty('display');
      }
    }

    // 读取当前 PDP 选中变体 ID（优先 variant-fields，其次 selected-variant JSON）
    getCurrentVariantId() {
      const vf = document.querySelector('variant-fields');
      if (vf && vf.currentVariant && vf.currentVariant.id != null) {
        return String(vf.currentVariant.id);
      }
      try {
        const raw = document.querySelector('[id="selected-variant"][type="application/json"]')?.textContent || '[]';
        const parsed = JSON.parse(raw);
        const variant = Array.isArray(parsed) ? parsed[0] : parsed;
        if (variant && variant.id != null) return String(variant.id);
      } catch (err) {
        // 解析失败忽略，走空值（视为未选中，仅展示不限制变体的券）
      }
      return '';
    }

    variantChangeHandler(event) {
      const variant = event.detail?.variant;
      if (variant && variant.id != null) {
        this.applyVariantFilter(String(variant.id));
      }
    }

    // 按配置的 Variant ID + 过滤类型，筛选展示对应的折扣券，并重新计算折叠
    applyVariantFilter(currentVariantId) {
      const id = String(currentVariantId || '');
      // 切换变体时重置为收起态
      const expanded = false;
      this.dataset.expanded = 'false';
      this.toggleButton?.setAttribute('aria-expanded', 'false');
      this.toggleButton?.setAttribute('aria-label', 'Show all discount codes');
      this.toggleIcon?.classList.remove('rotate-180');

      // 1. 先判定每张券是否适用于当前变体
      const applicable = [];
      this.items.forEach((li) => {
        const raw = li.dataset.variantIds
          ? li.dataset.variantIds.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
        let isApplicable = true;
        if (raw.length > 0) {
          const matched = raw.includes(id);
          isApplicable = this.filterType === 'include' ? matched : !matched;
        }
        li.dataset.filteredOut = String(!isApplicable);
        if (isApplicable) applicable.push(li);
      });

      this.hasApplicable = applicable.length > 0;

      // 2. 适用券中超出 max_show 的部分折叠，不适用的直接隐藏
      this.hiddenItems = [];
      applicable.forEach((li, idx) => {
        const folded = !expanded && idx >= this.maxShow;
        if (folded) {
          li.hidden = true;
          li.classList.add('hidden');
          this.hiddenItems.push(li);
        } else {
          li.hidden = false;
          li.classList.remove('hidden');
        }
      });
      this.items.forEach((li) => {
        if (li.dataset.filteredOut === 'true') {
          li.hidden = true;
          li.classList.add('hidden');
        }
      });

      // 3. 折叠按钮仅在确有可展开项时显示（基于适用券总数是否超出 maxShow，而非当前 hiddenItems 长度）
      // 因为展开态时 hiddenItems 为空，会导致按钮错误隐藏
      if (this.toggleButton) {
        const hasHiddenItems = applicable.length > this.maxShow;
        this.toggleButton.style.display = hasHiddenItems ? '' : 'none';
      }

      // 4. 折叠态下列表高度跟随可见项
      if (this.discountList) {
        this.discountList.style.height = expanded ? 'auto' : '';
      }

      this.renderVisibility();
    }

    // 更新复制按钮可见文案：仅更新内部 label 节点，保留 sr-only 的优惠码上下文
    setCopyLabel(button, text) {
      const label = button.querySelector('[data-copy-label]');
      if (label) {
        label.textContent = text;
      } else {
        button.textContent = text;
      }
    }

    // 置为已复制态：背景色透明度降低 50%
    markCopyButtonActive(button) {
      if (!button.dataset.originalBgColor) {
        button.dataset.originalBgColor = button.style.backgroundColor;
      }

      const computed = getComputedStyle(button).backgroundColor;
      const match = computed.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
      if (match) {
        button.style.backgroundColor = `rgba(${match[1]}, ${match[2]}, ${match[3]}, 0.5)`;
      }
    }

    // 恢复按钮默认态：文案 + 背景色
    restoreCopyButton(button) {
      if (!button) return;

      // 先移除 live 区域再恢复文案，避免 "Copied → Copy" 的恢复动作被读屏播报
      button.removeAttribute('aria-live');
      this.setCopyLabel(button, button.dataset.defaultText || 'Copy');

      if (button.dataset.originalBgColor) {
        button.style.backgroundColor = button.dataset.originalBgColor;
        delete button.dataset.originalBgColor;
      }
    }

    async handleCopy(event) {
      const button = event.currentTarget;
      const code = button?.dataset?.code || '';

      if (!button || !code) return;

      await copyString(code, (success) => {
        if (success) {
          // 3 秒内复制了其它 code，上一个已复制按钮立即恢复
          if (this.activeCopyButton && this.activeCopyButton !== button) {
            this.restoreCopyButton(this.activeCopyButton);
          }

          this.activeCopyButton = button;
          // 先挂上 live 区域再改文案，让 "Copied" 状态变化对读屏播报
          button.setAttribute('aria-live', 'polite');
          this.setCopyLabel(button, button.dataset.copiedText || 'Copied');
          this.markCopyButtonActive(button);
          window.pushSuccessMessage?.(this.copySuccessText);
        } else {
          window.pushSuccessMessage?.(this.copyFailedText);
        }
      });

      if (this.copyResetTimer) {
        window.clearTimeout(this.copyResetTimer);
      }

      this.copyResetTimer = window.setTimeout(() => {
        this.restoreCopyButton(this.activeCopyButton);
        this.activeCopyButton = null;
        this.copyResetTimer = null;
      }, 3000);
    }
  });
}
