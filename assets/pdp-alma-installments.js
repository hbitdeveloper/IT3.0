/**
 * 4.0 5.0六个商品页共用的 Alma 分期提示。Liquid 读取商品 Metafield，留空时传入 12 期，
 * 并提供商户 ID、当前变体和变体价格表；此文件负责切换变体时更新官方 Widget。
 * 注意：商详页可能同时加载 Alma 3.x 和 4.x SDK（大概率是加载了Alma-Widget应用）
 * loadAlma 会复用已有的 window.Alma.Widgets，会导致当前主题区块无法加载使用。
 * Alma - Widget 应用区块与主题的 Alma 区块独立渲染，应用区块的长分期金额可能只在弹窗显示。
 * 官方参数及动态重绘：https://github.com/alma/widgets/blob/master/documentation.md
 */
(() => {
  // 同一页面可能重复加载此脚本，自定义元素只注册一次。
  if (customElements.get('pdp-alma-installments')) return;

  const sdkBase = 'https://cdn.jsdelivr.net/npm/@alma/widgets@4.7.1/dist/';
  const sdkUrl = sdkBase + 'widgets.umd.js';
  const defaultInstallmentText = '({price})/mo for 6 months at 0% APR';
  let sdkPromise;

  // 与统一分期弹窗共用样式标记。优先复用现有 SDK，并让并发调用等待同一个 Promise。
  // 加载或复用 Alma SDK 和样式，返回就绪的 Alma 对象。
  function loadAlma() {
    if (!document.querySelector('[data-installment-alma-style]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = sdkBase + 'widgets.min.css';
      link.dataset.installmentAlmaStyle = '';
      document.head.append(link);
    }
    if (window.Alma?.Widgets) return Promise.resolve(window.Alma);
    if (sdkPromise) return sdkPromise;

    sdkPromise = (async () => {
      let script = [...document.scripts].find((item) => item.src === sdkUrl);
      const ownsScript = !script;
      if (ownsScript) {
        script = document.createElement('script');
        script.src = sdkUrl;
        script.async = true;
        document.head.append(script);
      }

      // 脚本标签可能仍在加载，等到 Widgets API 就绪或超时。失败时只移除当前组件创建的标签。
      const deadline = Date.now() + 12000;
      while (!window.Alma?.Widgets && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (window.Alma?.Widgets) return window.Alma;
      if (ownsScript) script.remove();
      throw new Error('Alma Widget unavailable');
    })().catch((error) => {
      sdkPromise = undefined;
      throw error;
    });
    return sdkPromise;
  }

  const planOptionSelector = '.alma-payment-plans-eligibility-options [role="option"]';
  const eligibilityVersions = ['4.7.0', '4.7.1', '4.8.0'];

  function getEligibilityKey(domain, merchantId, amount, plans, country, version) {
    const input = domain + merchantId + amount + JSON.stringify(plans) + 'undefined' + country + 'undefinedv' + version;
    return input.split('').reduce((hash, character) => ((hash << 5) - hash + character.charCodeAt(0)) | 0, 0)
      .toString().replace('-', 'A');
  }

  // SDK 4.7.0 / 4.7.1 / 4.8.0 的兼容处理。命中过期缓存时，SDK 可能清空 sessionStorage 并跳过本轮请求。
  // 按 SDK 的键规则只移除当前商户、金额、方案及配送国家对应的过期项。
  // 键里的两个 undefined 分别对应未传入的账单国家和商户承担费用选项。升级 SDK 时需核对键规则和有效期。
  // 渲染前清除当前报价对应的过期资格缓存。
  function removeExpiredEligibility(domain, merchantId, amount, plans, country) {
    // These SDK versions can skip the request and clear sessionStorage when a cache entry expires.
    try {
      for (const version of eligibilityVersions) {
        const key = getEligibilityKey(domain, merchantId, amount, plans, country, version);
        const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
        if (cached?.timestamp && Date.now() - cached.timestamp >= 3600000) sessionStorage.removeItem(key);
      }
    } catch {
      // A blocked storage API must not interrupt the rest of the product page.
    }
  }

  // Alma 4.7.x / 4.8.0 将报价写入当前会话缓存。读取同一次请求的还款计划，不发第二次报价请求。
  function getInstallmentSummary(keys, amount, installments, locale, template) {
    for (const key of keys) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
        if (!cached?.timestamp || Date.now() - cached.timestamp >= 3600000 || !Array.isArray(cached.value)) continue;
        const quote = cached.value.find((plan) => plan.eligible === true && plan.purchase_amount === amount && plan.installments_count === installments);
        const payments = quote?.payment_plan;
        if (!Array.isArray(payments) || payments.length !== installments) continue;
        if (payments.some((payment) => !Number.isSafeInteger(payment?.total_amount) || payment.total_amount < 0)) continue;

        // 合并连续同金额的期数，保留首期与后续期金额不同时的顺序。
        const groups = [];
        for (const { total_amount: cents } of payments) {
          const previous = groups[groups.length - 1];
          if (previous?.cents === cents) previous.count++;
          else groups.push({ cents, count: 1 });
        }
        const format = new Intl.NumberFormat(locale || undefined, { style: 'currency', currency: 'EUR' });
        if (template !== undefined) {
          const amounts = groups.map(({ cents }) => cents);
          const min = format.format(Math.min(...amounts) / 100);
          const max = format.format(Math.max(...amounts) / 100);
          const price = min === max ? min : min + '–' + max;
          if (template === defaultInstallmentText || !template.trim()) {
            // 默认示例的期数和 APR 使用 Alma 实际返回的值。
            const rate = quote.annual_interest_rate;
            const apr = Number.isFinite(rate)
              ? ' at ' + new Intl.NumberFormat(locale || undefined, { style: 'percent', maximumFractionDigits: 2 }).format(rate / 1000000) + ' APR'
              : '';
            return '(' + price + ')/mo for ' + installments + ' months' + apr;
          }
          return template.replaceAll('{price}', () => price);
        }
        return groups.map(({ count, cents }) => count + ' × ' + format.format(cents / 100)).join(' + ');
      } catch {
        // 缓存不可读时继续显示 Alma 原生入口，详情仍可在弹窗查看。
      }
    }
    return '';
  }

  class PdpAlmaInstallments extends HTMLElement {
    static get observedAttributes() {
      return ['data-purchase-amount'];
    }

    // 套餐总价更新时重新报价，商品卡片也可直接提供独立的初始金额。
    attributeChangedCallback(name, oldValue, newValue) {
      if (this.listeners && oldValue !== newValue) this.updateAmount(Number(newValue));
    }

    // 区块挂载时读取配置、监听变体切换并渲染初始报价。
    connectedCallback() {
      if (this.listeners) return;

      const installments = Number(this.dataset.installments);
      if (!Number.isSafeInteger(installments) || installments < 1) return;

      this.host = this.querySelector('[data-alma-host]');
      this.summary = this.querySelector('[data-alma-summary]');
      const variants = this.querySelector('[data-alma-variants]');
      this.variants = variants ? JSON.parse(variants.textContent) : null;
      this.installments = installments;
      this.isProductBlock = this.dataset.almaPdpVersion !== undefined;
      this.listeners = new AbortController();
      this.modalHost = this.closest('[data-cart-alma]') ? null : this.querySelector('[data-alma-modal]');
      if (this.modalHost) {
        const options = { capture: true, signal: this.listeners.signal };
        this.host.addEventListener('click', (event) => this.openAllPlans(event), options);
        this.host.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') this.openAllPlans(event);
        }, options);
      }
      // 官方 add() 不等待报价完成。观察 4.7.x 正式报价的容器，保持骨架屏和无资格结果隐藏。
      // 该类名依赖 SDK 渲染结构，升级时需核对。
      this.observer = new MutationObserver(() => {
        if (!this.rendered) return;
        this.hidden = !this.host.querySelector('.alma-payment-plans-container');
        if (!this.summary || !this.summaryKeys || (!this.isProductBlock && !this.summary.hidden)) return;
        const installments = this.getSelectedInstallments();
        const text = !this.hidden && [6, 10, 12].includes(installments)
          ? getInstallmentSummary(this.summaryKeys, this.amount, installments, this.dataset.locale, this.dataset.installmentText)
          : '';
        if (this.summary.textContent !== text) this.summary.textContent = text;
        this.summary.hidden = !text;
      });
      this.observer.observe(this.host, {
        childList: true,
        subtree: true,
        attributes: this.isProductBlock,
        ...(this.isProductBlock && { attributeFilter: ['aria-selected'] })
      });

      if (this.dataset.purchaseAmount !== undefined) {
        this.updateAmount(Number(this.dataset.purchaseAmount));
        return;
      }

      const options = { signal: this.listeners.signal };
      // 4.0 和 5.0 的变体选择器都在 document 上派发此事件。
      document.addEventListener('variantChangeEvent', (event) => {
        this.selectVariant(event.detail?.variant?.id);
      }, options);

      // 优先使用 URL 中可识别的本商品变体，否则使用 Liquid 提供的初始变体。
      const variantFromUrl = new URLSearchParams(window.location.search).get('variant');
      this.selectVariant(this.variants[variantFromUrl] ? variantFromUrl : this.dataset.variantId);
    }

    // 主题编辑器卸载区块时释放监听与观察器，重新挂载时再按当前变体渲染。
    // 区块卸载时清理变体监听、报价观察器和渲染状态。
    disconnectedCallback() {
      this.listeners?.abort();
      this.observer?.disconnect();
      this.modal?.close();
      this.listeners = undefined;
      this.amount = undefined;
      this.rendered = false;
      this.hidden = true;
    }

    // 保留徽标的指定期数，点击时由独立的 Alma Modal 查询当前金额的全部方案。
    getSelectedInstallments(option) {
      if (!this.isProductBlock) return this.installments;
      const selected = option || this.host.querySelector(planOptionSelector + '[aria-selected="true"]');
      return Number(selected?.textContent.trim().match(/^(\d+)x$/)?.[1]) || this.installments;
    }

    openAllPlans(event) {
      const option = this.isProductBlock ? event.target.closest(planOptionSelector) : null;
      const trigger = option || event.target.closest('[aria-haspopup="dialog"], .alma-payment-plans-active-option, .alma-payment-plans-payment-info a');
      const alma = window.Alma;
      if (!trigger || this.hidden || !this.widgets || !alma?.Widgets?.Modal) return;

      event.preventDefault();
      event.stopPropagation();
      if (this.modal) return;

      // Alma 4.7.x 的独立 Modal 默认选首项，弹窗按钮出现后选中当前徽标期数。
      const modalSelector = '[id="alma-widget-modal-main-container"]';
      const installments = this.getSelectedInstallments(option);
      const existingDialogs = new Set(document.querySelectorAll(modalSelector));
      const defaultPlanObserver = new MutationObserver(() => {
        const dialog = [...document.querySelectorAll(modalSelector)].find((element) => !existingDialogs.has(element));
        const buttons = dialog?.querySelectorAll('.alma-eligibility-modal-eligibility-options button[aria-pressed]');
        if (!buttons?.length) return;
        defaultPlanObserver.disconnect();
        const currentPlan = [...buttons].find((button) => button.textContent.trim() === installments + 'x');
        if (currentPlan && currentPlan.getAttribute('aria-pressed') !== 'true') currentPlan.click();
      });

      const { merchantId, locale } = this.dataset;
      const country = this.dataset.country || undefined;
      removeExpiredEligibility(alma.ApiMode.LIVE, merchantId, this.amount, undefined, country);
      this.modal = this.widgets.add(alma.Widgets.Modal, {
        container: '#' + CSS.escape(this.modalHost.id),
        purchaseAmount: this.amount,
        locale,
        customerShippingCountry: country,
        onClose: () => {
          defaultPlanObserver.disconnect();
          this.modal = undefined;
          if (this.isConnected && !this.hidden && trigger.isConnected) trigger.focus();
        }
      });
      defaultPlanObserver.observe(document.body, { childList: true, subtree: true });
      this.modal.open();
    }

    // 按变体 ID 查找售价，再用该售价和商品指定期数渲染 Alma Widget。
    selectVariant(variantId) {
      // 用当前商品的变体 ID 查整数价格，自动忽略其他商品事件。同价时无需重复报价。
      this.updateAmount(this.variants?.[variantId]);
    }

    // 已知实际售价时按金额生成报价，商品卡片和套装复用同一渲染入口。
    async updateAmount(amount) {
      if (!Number.isSafeInteger(amount) || amount === this.amount) return;

      // 切换时先隐藏旧报价。渲染版本号防止快速切换时较早的异步任务覆盖最新结果。
      this.amount = amount;
      this.summaryKeys = undefined;
      if (this.summary) {
        this.summary.hidden = true;
        this.summary.textContent = '';
      }
      this.rendered = false;
      this.hidden = true;
      this.modal?.close();
      const revision = this.revision = (this.revision || 0) + 1;
      if (amount <= 0) return;
      const listeners = this.listeners;
      try {
        const alma = await loadAlma();
        if (this.listeners !== listeners || this.revision !== revision) return;

        const { merchantId, locale } = this.dataset;
        const country = this.dataset.country || undefined;
        const domain = alma.ApiMode.LIVE;
        this.widgets ||= alma.Widgets.initialize(merchantId, domain);
        // plans 只传商品指定的期数。宽松的金额边界让实际资格仍由 Alma 商户配置决定。
        // purchaseAmount 使用欧分。hideIfNotEligible 隐藏不可用方案，提示和弹窗由官方 Widget 渲染。
        const plans = this.isProductBlock
          ? undefined
          : [{ installmentsCount: this.installments, minAmount: 0, maxAmount: Number.MAX_SAFE_INTEGER }];
        removeExpiredEligibility(domain, merchantId, amount, plans, country);
        if (this.isProductBlock || [6, 10, 12].includes(this.installments)) {
          this.summaryKeys = eligibilityVersions.map((version) => getEligibilityKey(domain, merchantId, amount, plans, country, version));
        }

        // SDK 会卸载同一容器的上一份 Widget；价格变化时按官方方式重新调用 add。
        this.widgets.add(alma.Widgets.PaymentPlans, {
          container: '#' + CSS.escape(this.host.id),
          purchaseAmount: amount,
          locale,
          customerShippingCountry: country,
          plans,
          ...(this.isProductBlock && { suggestedPaymentPlan: this.installments }),
          hideIfNotEligible: true,
          hideBorder: true
        });
        this.rendered = true;
      } catch {
        // 失败时保持隐藏，并允许下次收到同一金额的变体事件时重试。
        if (this.listeners === listeners && this.revision === revision) this.amount = undefined;
      }
    }
  }

  customElements.define('pdp-alma-installments', PdpAlmaInstallments);
})();
