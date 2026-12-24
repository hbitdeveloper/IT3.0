/*
 * 统一分期概览：添加 installment-overview section 到店铺 overlay-group。
 * 入口由调用页面提供，使用多行条目的分期聚合类型或 jds-button[data-installment-open]。
 * 跨商品入口通过 data-product-id / data-variant-id / data-amount / data-product-url 传入上下文。
 * 也支持 document 上的 installment:open 和 installment:update CustomEvent，detail 字段：
 * { productId, variantId, amount, currency, country, locale, productUrl, variants, target, trigger }。
 * target 为可选 section 元素 ID，trigger 为可选的返回焦点元素；variants 为可选变体列表。
 * amount 使用 Shopify 的整数价格值（19999 = USD 199.99，3000000 = JPY 30000），
 * 当前默认展示变体单价。外部更新应显式传入 productId，防止多个商品间串值。
 * Shop Pay 需要同站 productUrl，以 Section Rendering API 获取原生 payment_terms。
 */
(() => {
  // section 被主题编辑器重新加载时，避免重复注册同名自定义元素。
  if (customElements.get('installment-overview')) return;

  // 同一脚本的并发请求共用 Promise；SDK 已由店铺 App 注入时直接复用。
  const scripts = new Map();
  const entrySelector = '[data-installment-open], [data-v5-mr-installment-trigger]';
  // script 标签存在不代表 SDK 已初始化，等待实际 API 就绪并限制等待时长。
  const waitFor = (ready) => new Promise((resolve, reject) => {
    const started = Date.now();
    const poll = () => {
      if (ready()) return resolve();
      if (Date.now() - started > 12000) return reject(new Error('Installment SDK unavailable'));
      setTimeout(poll, 100);
    };
    poll();
  });
  const loadScript = (src, ready, attributes = {}) => {
    if (ready()) return Promise.resolve();
    if (scripts.has(src)) return scripts.get(src);
    const promise = (async () => {
      const existing = [...document.scripts].find((script) => script.src === src);
      if (!existing) {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.dataset.installmentLoader = 'true';
        Object.entries(attributes).forEach(([key, value]) => script.setAttribute(key, value));
        document.head.appendChild(script);
      }
      await waitFor(ready);
    })().catch((error) => {
      // 失败后允许重试，只移除本组件创建的脚本，不删除其他 App 注入的标签。
      scripts.delete(src);
      const failed = [...document.scripts].find((script) => script.src === src);
      if (failed?.dataset.installmentLoader === 'true' && !ready()) failed.remove();
      throw error;
    });
    scripts.set(src, promise);
    return promise;
  };
  class InstallmentOverview extends HTMLElement {
    connectedCallback() {
      if (this.abortController) return;
      this.abortController = new AbortController();
      const options = { signal: this.abortController.signal };
      this.dialog = this.querySelector('[data-installment-dialog]');
      // Liquid 提供初始变体列表，用于恢复价格，以及识别不携带 productId 的旧版事件。
      this.variants = JSON.parse(this.querySelector('[data-installment-variants]').content.textContent || 'null') || [];
      this.state = {
        productId: this.dataset.productId,
        variantId: this.dataset.variantId,
        amount: Number(this.dataset.amount),
        currency: this.dataset.currency,
        country: this.dataset.country,
        locale: this.dataset.locale,
      };
      const initialVariant = this.variants.find((item) => String(item.id) === String(this.state.variantId));
      if (initialVariant) this.state.amount = Number(this.getVariantAmount(initialVariant));
      // 保留后台区块顺序；每行独立维护配置、容器和异步渲染版本。
      this.rows = [...this.querySelectorAll('[data-installment-provider]')].map((element) => ({
        element,
        // Liquid 已合并后台覆盖值与测试店铺默认 Key，其他店铺留空时复用已有 App 配置。
        config: { ...JSON.parse(element.dataset.config), public_key: element.dataset.publicKey },
        host: element.querySelector('[data-installment-host]'),
        revision: 0,
      }));
      // 动态插入入口后也可启动空闲预加载，不改变入口文案或交互。
      this.entryObserver = new MutationObserver((records) => {
        if (records.some((record) => [...record.addedNodes, ...record.removedNodes].some((node) => node.nodeType === 1 && (node.matches(entrySelector) || node.querySelector(entrySelector))))) {
          if (document.readyState === 'complete') this.schedulePreparation();
        }
      });
      this.entryObserver.observe(document.body, { childList: true, subtree: true });
      // 为商品首屏资源让路；SDK 就绪不等于当前商品已获得分期资格。
      if (document.readyState === 'complete') this.schedulePreparation();
      else window.addEventListener('load', () => this.schedulePreparation(), { ...options, once: true });
      // 委托到 document，使后续动态插入的商品入口也能打开公共弹窗。
      document.addEventListener('click', (event) => {
        const trigger = event.target.closest?.('[data-installment-open]');
        if (!trigger || (trigger.dataset.installmentTarget && trigger.dataset.installmentTarget !== this.id)) return;
        event.preventDefault();
        this.open(trigger.dataset, trigger);
      }, options);
      document.addEventListener('installment:open', (event) => {
        if (event.detail?.target && event.detail.target !== this.id) return;
        this.open(event.detail || {}, event.detail?.trigger);
      }, options);
      document.addEventListener('variantChangeEvent', (event) => this.onVariantChange(event.detail || {}), options);
      // 外部价格更新必须匹配当前商品，避免商品卡片之间互相覆盖金额。
      document.addEventListener('installment:update', (event) => {
        if (String(event.detail?.productId || '') === String(this.state.productId)) this.update(event.detail);
      }, options);
      // 编辑器选中 section 或区块时自动展开，便于预览后台文案和分期配置。
      document.addEventListener('shopify:section:select', (event) => {
        if (event.detail.sectionId === this.dataset.sectionId) this.open();
      }, options);
      document.addEventListener('shopify:block:select', (event) => {
        if (this.contains(event.target)) this.open();
      }, options);
      // 兼容 jds-dialog 自带的关闭方式，关闭后把键盘焦点还给打开弹窗的入口。
      this.closeObserver = new MutationObserver(() => {
        if (this.dialog.getAttribute('open') !== 'true') {
          clearTimeout(this.loadingTimer);
          clearInterval(this.sdkRetryTimer);
          this.loadingTimer = null;
          this.sdkRetryTimer = null;
          this.rows.forEach((row) => {
            if (row.element.hasAttribute('aria-busy')) {
              row.revision += 1;
              row.renderKey = null;
              row.element.removeAttribute('aria-busy');
              row.element.removeAttribute('data-installment-loading-row');
            }
          });
          this.trigger?.focus();
        }
      });
      this.closeObserver.observe(this.dialog, { attributes: true, attributeFilter: ['open'] });
      // 官方 SDK 可能异步写入 Shadow DOM 或 iframe，按实际内容高度同步空行状态。
      if (window.ResizeObserver) {
        this.contentObserver = new ResizeObserver(() => this.scheduleEmptyRows());
        this.rows.forEach((row) => this.contentObserver.observe(row.host));
      }
    }

    disconnectedCallback() {
      // 主题编辑器卸载 section 时清理全局监听，同时让尚未完成的渲染任务失效。
      this.abortController?.abort();
      this.abortController = null;
      this.closeObserver?.disconnect();
      this.contentObserver?.disconnect();
      this.entryObserver?.disconnect();
      clearTimeout(this.loadingTimer);
      clearInterval(this.sdkRetryTimer);
      this.loadingTimer = null;
      this.sdkRetryTimer = null;
      if (window.cancelIdleCallback) window.cancelIdleCallback(this.idleTask);
      else clearTimeout(this.idleTask);
      this.idleTask = null;
      this.resourcesPromise = null;
      if (this.visibilityFrame) cancelAnimationFrame(this.visibilityFrame);
      this.visibilityFrame = null;
      this.rows?.forEach((row) => { row.revision += 1; });
    }

    schedulePreparation() {
      if (this.resourcesPromise || this.idleTask != null) return;
      const hasEntry = [...document.querySelectorAll(entrySelector)].some((trigger) => !trigger.dataset.installmentTarget || trigger.dataset.installmentTarget === this.id);
      if (!hasEntry) return;
      const prepare = () => {
        this.idleTask = null;
        if (this.isConnected && this.abortController) this.prepareResources();
      };
      this.idleTask = window.requestIdleCallback
        ? window.requestIdleCallback(prepare, { timeout: 2000 })
        : setTimeout(prepare, 200);
    }

    prepareResources() {
      if (this.resourcesPromise) return this.resourcesPromise;
      const providers = new Set();
      const rows = this.rows.filter((row) => !providers.has(row.config.provider) && providers.add(row.config.provider));
      this.resourcesPromise = Promise.allSettled(rows.map((row) => this.prepare(row, true)));
      return this.resourcesPromise;
    }

    startLoadingWindow() {
      clearTimeout(this.loadingTimer);
      this.loadingExpired = false;
      // 只限制用户看到的等待时间，官方 SDK 和方案请求继续执行。
      this.loadingTimer = setTimeout(() => {
        this.loadingTimer = null;
        this.loadingExpired = true;
        this.syncEmptyRows();
      }, 3000);
    }

    isSDKReady(row) {
      switch (row.config.provider) {
        case 'affirm': return typeof window.affirm?.ui?.refresh === 'function';
        case 'klarna': return typeof window.Klarna?.OnsiteMessaging?.refresh === 'function' || typeof window.KlarnaOnsiteService?.push === 'function';
        case 'paidy': return typeof window._paidy === 'function';
        case 'paypal': return !!window.paypal?.Messages;
        case 'splitit': return !!customElements.get('spt-one-liner');
        case 'alma': return !!window.Alma?.Widgets;
        case 'shop_pay': return !!customElements.get('shopify-payment-terms');
        default: return true;
      }
    }

    watchLateSDK() {
      if (this.sdkRetryTimer != null || this.dialog.getAttribute('open') !== 'true') return;
      // 仅重试曾因 SDK 未就绪而失败的行；业务接口失败不自动循环请求。
      this.sdkRetryTimer = setInterval(() => {
        if (!this.isConnected || this.dialog.getAttribute('open') !== 'true') return;
        this.rows.forEach((row) => {
          if (row.element.hidden || !row.awaitingSDK || !this.isSDKReady(row)) return;
          row.awaitingSDK = false;
          this.renderRow(row);
        });
        if (!this.rows.some((row) => !row.element.hidden && row.awaitingSDK)) {
          clearInterval(this.sdkRetryTimer);
          this.sdkRetryTimer = null;
        }
      }, 500);
    }

    onVariantChange(detail) {
      const variant = detail.variant;
      if (!variant) return;
      const knownVariant = this.variants.find((item) => String(item.id) === String(variant.id));
      const productId = detail.productId || variant.product_id;
      // 新事件优先按商品 ID 判断，旧事件则按当前商品的变体列表识别来源。
      if (productId && String(productId) !== String(this.state.productId)) return;
      if (!productId && !knownVariant && String(variant.id) !== String(this.state.variantId)) return;
      this.update({
        variantId: variant.id,
        amount: this.getVariantAmount({ ...knownVariant, ...variant }),
      });
    }

    getVariantAmount(variant) {
      return variant.price;
    }

    update(context, render = true) {
      // 只保存有效的整数价格；弹窗关闭时也更新状态，下一次打开使用最新金额。
      const amount = Number(context.amount ?? this.state.amount);
      if (!Number.isFinite(amount) || amount < 0) return false;
      // 切换商品后清空旧变体列表，防止旧商品事件被误认为当前商品的更新。
      if (context.productId && String(context.productId) !== String(this.state.productId)) this.variants = [];
      this.state = { ...this.state, ...context, amount: Math.round(amount) };
      if (Array.isArray(context.variants)) this.variants = context.variants;
      if (render && this.dialog.getAttribute('open') === 'true') {
        this.startLoadingWindow();
        this.render();
      }
      return true;
    }

    open(context = {}, trigger) {
      const variants = context.variants || this.variants;
      const variant = variants.find((item) => String(item.id) === String(context.variantId));
      const next = { ...context };
      // 新商品未提供地址时不能沿用旧商品 URL 获取 Shop Pay 表单。
      if (context.productId && String(context.productId) !== String(this.state.productId)) next.productUrl = context.productUrl || undefined;
      // 仅传已知变体 ID 时可从列表补齐价格；未知新变体必须同时提供金额。
      if (context.variant) next.amount = this.getVariantAmount({ ...variant, ...context.variant });
      else if (variant && next.amount == null) next.amount = this.getVariantAmount(variant);
      if (next.variantId && String(next.variantId) !== String(this.state.variantId) && next.amount == null) return;
      if (!this.update(next, false)) return;
      this.trigger = trigger || document.activeElement;
      this.dialog.setAttribute('open', 'true');
      this.startLoadingWindow();
      this.render();
    }

    render() {
      const providers = new Set();
      this.rows.forEach((row) => {
        const config = row.config;
        // 按有效金额和供应商去重展示；实际分期资格、利率和期数由服务商组件计算。
        const eligible = this.state.amount > 0
          && !providers.has(config.provider);
        if (row.element.hidden !== !eligible) row.element.hidden = !eligible;
        if (eligible) {
          providers.add(config.provider);
          this.renderRow(row);
        } else {
          // 行被隐藏后，之前发起的 SDK 加载任务也不能再写回其显示状态。
          row.revision += 1;
          row.renderKey = null;
          row.awaitingSDK = false;
          row.element.removeAttribute('aria-busy');
          row.element.removeAttribute('data-installment-loading-row');
        }
      });
      this.syncEmptyRows();
    }

    scheduleEmptyRows() {
      if (this.visibilityFrame || !this.isConnected || this.dialog.getAttribute('open') !== 'true') return;
      this.visibilityFrame = requestAnimationFrame(() => {
        this.visibilityFrame = null;
        this.syncEmptyRows();
      });
    }

    syncEmptyRows() {
      if (!this.isConnected || this.dialog.getAttribute('open') !== 'true') return;
      let visible = false;
      // 先集中测量，再更新属性，避免每行交替读写造成重复布局。
      const measured = this.rows.map((row) => {
        if (row.element.hidden) return { row, empty: true };
        // PayPal 即使没有文案也保留占位高度，需检查实际消息 iframe，不能只测外层。
        const hasContent = row.config.provider === 'paypal'
          ? [...row.host.querySelectorAll('[data-pp-message] iframe')].some((frame) => frame.getBoundingClientRect().height > 0)
          : row.host.getBoundingClientRect().height > 0;
        const empty = row.failed || !hasContent;
        return { row, empty };
      });
      measured.forEach(({ row, empty }) => {
        if (row.element.hasAttribute('data-installment-empty-row') !== empty) row.element.toggleAttribute('data-installment-empty-row', empty);
        const inert = empty || row.element.hasAttribute('data-installment-loading-row');
        if (row.element.inert !== inert) row.element.inert = inert;
        if (!row.element.hidden && !empty && !row.element.hasAttribute('data-installment-loading-row')) visible = true;
      });
      const loading = !this.loadingExpired && this.rows.some((row) => !row.element.hidden && row.element.hasAttribute('aria-busy'));
      const loadingStatus = this.querySelector('[data-installment-loading]');
      if (loadingStatus) loadingStatus.hidden = !loading;
      this.querySelector('[data-installment-empty]').hidden = visible || loading;
    }

    async renderRow(row) {
      if (!row || row.element.hidden) return;
      const state = this.state;
      const renderKey = JSON.stringify([state.productId, state.variantId, state.amount, state.currency, state.country, state.locale, state.productUrl, row.config]);
      // 相同上下文复用结果和进行中的加载；失败行在下次打开或变价时仍可重试。
      if (row.renderKey === renderKey && !row.failed) return;
      const preserveContent = row.rendered && !row.failed && !row.element.hasAttribute('data-installment-empty-row');
      row.renderKey = renderKey;
      // 快速切换变体时，只允许最新版本的异步任务更新显示状态。
      const revision = ++row.revision;
      row.failed = false;
      row.awaitingSDK = false;
      row.element.setAttribute('aria-busy', 'true');
      row.element.removeAttribute('data-installment-empty-row');
      row.element.inert = false;
      row.element.toggleAttribute('data-installment-loading-row', !preserveContent);
      // visibility 保留宽度，防止 SDK 在 display:none 的节点内计算出错误布局。
      if (!preserveContent) row.host.style.visibility = 'hidden';
      try {
        await this.prepare(row);
        if (!this.isConnected || revision !== row.revision || this.dialog.getAttribute('open') !== 'true') return;
        // 调用官方渲染方法前恢复可见性，避免 SDK 跳过不可见节点。
        row.host.style.visibility = '';
        await this.paint(row);
        if (revision !== row.revision) return;
        row.rendered = true;
        row.host.style.visibility = '';
      } catch (error) {
        if (revision !== row.revision) return;
        row.failed = true;
        row.awaitingSDK = !this.isSDKReady(row);
        if (row.awaitingSDK) this.watchLateSDK();
        row.host.style.visibility = 'hidden';
        console.warn('Installment provider unavailable:', row.config.provider, error);
      } finally {
        if (revision === row.revision) {
          row.element.removeAttribute('aria-busy');
          row.element.removeAttribute('data-installment-loading-row');
          this.syncEmptyRows();
        }
      }
    }

    async prepare(row, sdkOnly = false) {
      // 准备官方 SDK，供空闲预加载和弹窗渲染共用；这里不计算月供。
      const config = row.config;
      switch (config.provider) {
        case 'affirm': {
          if (!config.public_key && !window._affirm_config?.public_api_key) throw new Error('Affirm public key required');
          const existingConfig = window._affirm_config || {};
          const script = existingConfig.script || 'https://cdn1.affirm.com/js/v2/affirm.js';
          if (!window.affirm) {
            // 优先复用商户初始化参数；未配置时按店铺基础地址推导，不使用访客选择的市场国家。
            const country = existingConfig.country_code || (this.dataset.shopCountry === 'CA' ? 'CAN' : 'USA');
            window._affirm_config = {
              ...existingConfig,
              public_api_key: existingConfig.public_api_key || config.public_key,
              script,
              country_code: country,
              locale: existingConfig.locale || (country === 'CAN' ? (this.state.locale.startsWith('fr') ? 'fr_CA' : 'en_CA') : 'en_US'),
            };
            // 官方队列引导；SDK 会在加载后消费配置及 ready 队列。
            const checkout = function () { checkout._.push(['set', arguments]); };
            checkout._ = [];
            for (const method of 'set add save post open empty reset on off trigger ready setProduct'.split(' ')) {
              checkout[method] = function () { checkout._.push([method, arguments]); };
            }
            for (const method of ['get', 'token', 'url', 'items']) checkout[method] = function () { };
            window.affirm = { checkout, ui: { _: [], ready() { this._.push(['ready', arguments]); } } };
            checkout(window._affirm_config);
          }
          await loadScript(window._affirm_config?.script || script, () => typeof window.affirm?.ui?.refresh === 'function');
          if (typeof window.affirm.ui.ready === 'function') {
            let ready = false;
            window.affirm.ui.ready(() => { ready = true; });
            await waitFor(() => ready);
          }
          break;
        }
        case 'klarna': {
          const ready = () => typeof window.Klarna?.OnsiteMessaging?.refresh === 'function' || typeof window.KlarnaOnsiteService?.push === 'function';
          if (ready()) break;
          // App 或产品模块已经注入脚本时，沿用其商户标识和环境，不再要求后台重复填写。
          const existing = [...document.scripts].find((script) => script.src.includes('js.klarna.com/web-sdk/v1/klarna.js') || script.src.includes('osm.klarnaservices.com/lib.js'));
          if (!existing && !config.public_key) throw new Error('Klarna client ID required');
          await loadScript(existing?.src || 'https://js.klarna.com/web-sdk/v1/klarna.js', ready, {
            'data-client-id': config.public_key,
            'data-environment': 'production',
          });
          break;
        }
        case 'paidy':
          await loadScript('https://cdn.paidy.com/promotional-messaging/general/paidy-upsell-widget.js', () => typeof window._paidy === 'function');
          break;
        case 'paypal': {
          if (window.paypal?.Messages) break;
          if (!config.public_key) throw new Error('PayPal client ID required');
          const params = new URLSearchParams({ 'client-id': config.public_key, components: 'messages', currency: this.state.currency });
          await loadScript(`https://www.paypal.com/sdk/js?${params}`, () => !!window.paypal?.Messages);
          break;
        }
        case 'splitit': {
          const ready = () => !!customElements.get('spt-one-liner');
          if (ready()) break;
          // 已存在但仍在加载的 App 脚本也应复用，避免重复加载或混用其他店铺配置。
          const existing = [...document.scripts].find((script) => script.src.includes('web-components.splitit.com/'));
          const src = existing?.src || config.splitit_script || row.element.dataset.splititDefaultScript;
          if (src) await loadScript(src, ready);
          else await waitFor(ready);
          break;
        }
        case 'alma':
          if (!config.merchant_id) throw new Error('Alma merchant ID required');
          if (!document.querySelector('[data-installment-alma-style]')) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://cdn.jsdelivr.net/npm/@alma/widgets@4.7.1/dist/widgets.min.css';
            link.dataset.installmentAlmaStyle = '';
            document.head.appendChild(link);
          }
          await loadScript('https://cdn.jsdelivr.net/npm/@alma/widgets@4.7.1/dist/widgets.umd.js', () => !!window.Alma?.Widgets);
          // 同一供应商行复用商户实例，变价时只重建容器内的方案展示。
          row.alma ||= window.Alma.Widgets.initialize(config.merchant_id, window.Alma.ApiMode.LIVE);
          break;
        case 'shop_pay':
          if (sdkOnly) await waitFor(() => !!customElements.get('shopify-payment-terms'));
          else await this.prepareShopPay(row);
          break;
      }
    }

    async prepareShopPay(row) {
      const revision = row.revision;
      // 表单可能由当前商品页输出；其他页面按入口地址请求同一个全局 section。
      const productId = String(this.state.productId || '');
      row.formProductId ||= row.host.querySelector('[data-installment-payment-terms]')?.dataset.productId;
      if (row.host.querySelector('form') && row.formProductId === productId) return;
      if (!this.state.productUrl || !window.Jackery?.Utils?.get) throw new Error('Shop Pay product context required');
      const url = new URL(this.state.productUrl, window.location.origin);
      if (url.origin !== window.location.origin) throw new Error('Invalid product URL');
      const sectionId = this.dataset.sectionId;
      const html = await window.Jackery.Utils.get(url.href, { sections: sectionId, variant: this.state.variantId });
      // 请求期间若用户已切换商品，丢弃本次返回的表单。
      if (!this.isConnected || row.revision !== revision || String(this.state.productId) !== productId) return;
      const content = new DOMParser().parseFromString(html[sectionId] || '', 'text/html');
      const container = content.querySelector('[data-installment-payment-terms]');
      if (container?.dataset.productId !== productId) throw new Error('Shop Pay product mismatch');
      const form = container.querySelector('form');
      if (!form) throw new Error('Shop Pay form unavailable');
      row.host.replaceChildren(form);
      row.formProductId = productId;
    }

    async paint(row) {
      const config = row.config;
      const state = this.state;
      const locale = state.locale.includes('-') ? state.locale : `${state.locale}-${state.country}`;
      // PayPal、Splitit 和 Paidy 接收主货币金额；Affirm、Klarna、Alma 保留整数值。
      const amount = (state.amount / 100).toFixed(2);
      // 优先复用已有节点，保留官方 SDK 挂载的内容及属性监听。
      const node = (selector, tag, attributes) => {
        let element = row.host.querySelector(selector);
        if (!element) {
          element = document.createElement(tag);
        }
        // 官方自定义元素连接页面时就读取参数，必须先设置属性再挂载。
        Object.entries(attributes).forEach(([key, value]) => {
          if (element.getAttribute(key) !== String(value)) element.setAttribute(key, value);
        });
        if (!row.host.contains(element)) row.host.replaceChildren(element);
        return element;
      };
      switch (config.provider) {
        case 'affirm':
          // 与 v5-product-row-multi 一致，仅提供金额和展示参数，Logo、月供和链接由 SDK 生成。
          node('.affirm-as-low-as', 'p', { class: 'affirm-as-low-as', 'data-amount': state.amount, 'data-page-type': 'product', 'data-affirm-color': 'blue', 'data-learnmore-show': 'true' });
          window.affirm.ui.refresh();
          break;
        case 'klarna':
          // Demo 店铺与 v5-product-row-multi 保持一致，使用 de-DE；其他店铺沿用当前市场语言。
          node('klarna-placement', 'klarna-placement', { 'data-key': 'credit-promotion-badge', 'data-locale': this.dataset.klarnaLocale || locale, 'data-purchase-amount': state.amount });
          if (typeof window.Klarna?.OnsiteMessaging?.refresh === 'function') window.Klarna.OnsiteMessaging.refresh();
          else window.KlarnaOnsiteService.push({ eventName: 'refresh-placements' });
          break;
        case 'paidy': {
          const widget = node('._paidy-promotional-messaging', 'div', { class: '_paidy-promotional-messaging', 'data-amount': amount, 'data-alignment': 'start', 'data-font-size': '13px' });
          widget.toggleAttribute('data-6-pay-enabled', config.paidy_six);
          widget.toggleAttribute('data-12-pay-enabled', config.paidy_twelve);
          window._paidy('pm:refresh');
          break;
        }
        case 'paypal': {
          const fresh = !row.host.querySelector('[data-pp-message]');
          const widget = node('[data-pp-message]', 'div', { 'data-pp-message': '', 'data-pp-amount': amount, 'data-pp-currency': state.currency, 'data-pp-placement': 'product', 'data-pp-style-layout': 'text', 'data-pp-style-logo-type': 'primary', 'data-pp-style-logo-position': 'left' });
          // PayPal 会监听已有节点的金额属性，仅新建节点时显式调用 render。
          if (fresh) {
            // 并发更新共用首次渲染；失败时移除残留节点，让下次打开重新初始化。
            row.paypalRender = Promise.resolve().then(() => window.paypal.Messages({
              onRender: () => this.scheduleEmptyRows(),
            }).render(widget)).catch((error) => {
              widget.remove();
              throw error;
            });
          }
          if (row.paypalRender) await row.paypalRender;
          break;
        }
        case 'splitit': {
          // 期数跟随后台配置，{price} 留给官方组件生成带币种的每期金额。
          const text = (config.splitit_text?.trim() || 'Pay with Splitit: {price}/month for {installments} months.').replaceAll('{installments}', String(config.installments));
          node('spt-one-liner', 'spt-one-liner', { amount, installments: config.installments, currency_code: state.currency, text_option: 'payment-a-month-number-of-payments', text_custom: text, text_size: '13', text_color: '#242f20', learn_more_color: '#242f20', logo_color: '#39bca7' });
          break;
        }
        case 'alma': {
          const options = { container: `#${row.host.id}`, purchaseAmount: state.amount, locale: state.locale, hideIfNotEligible: false, hideBorder: true };
          // 4.7.x 遇到过期缓存会清空 sessionStorage，却跳过本轮请求并停在骨架屏。
          // 仅删除当前商户、金额对应的过期项，保留其他业务数据和未过期方案。
          // 同时兼容店铺此前已加载的 4.7.0；升级 SDK 时需核对其缓存键规则。
          try {
            ['4.7.0', '4.7.1'].forEach((version) => {
              const value = `${window.Alma.ApiMode.LIVE}${config.merchant_id}${state.amount}undefinedundefinedundefinedundefinedv${version}`;
              const key = value.split('').reduce((hash, character) => ((hash << 5) - hash + character.charCodeAt(0)) | 0, 0).toString().replace('-', 'A');
              const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
              if (cached?.timestamp && Date.now() - cached.timestamp >= 3600000) sessionStorage.removeItem(key);
            });
          } catch (error) {
            // 浏览器限制存储时仍尝试官方组件，由下方等待及超时处理展示结果。
          }
          const revision = row.revision;
          row.element.setAttribute('data-installment-loading-row', '');
          row.host.style.visibility = 'hidden';
          // 不再从主题配置方案 JSON，直接使用 Alma 商户已开通的官方方案。
          // 官方 add 会卸载同一容器内的旧实例，重新计算当前金额。
          row.alma.add(window.Alma.Widgets.PaymentPlans, options);
          // add 并不等待方案接口完成；骨架屏不能作为成功内容，超时沿用失败行隐藏逻辑。
          await waitFor(() => !this.isConnected || revision !== row.revision || !!row.host.querySelector('.alma-payment-plans-container'));
          break;
        }
        case 'shop_pay': {
          // Shop Pay 通过变体 ID 获取价格，不接受其他供应商使用的自定义金额参数。
          const input = row.host.querySelector('input[name="id"]');
          if (!input || !state.variantId) throw new Error('Shop Pay variant required');
          input.value = state.variantId;
          input.dispatchEvent(new Event('change', { bubbles: true }));
          break;
        }
      }
    }
  }

  customElements.define('installment-overview', InstallmentOverview);
})();
