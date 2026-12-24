if(!customElements.get('cart-remove-button')) {
  class CartRemoveButton extends HTMLElement {
    constructor() {
      super();
      this.addEventListener('click', (event) => {
        event.preventDefault();
        const cartItems = this.closest('cart-items') || this.closest('cart-drawer-items');
        cartItems.updateQuantity(this.dataset.index, 0);
      });
    }
  }
  customElements.define('cart-remove-button', CartRemoveButton);
}

class CartItems extends HTMLElement {
  constructor() {
    super();

    this.lineItemStatusElement = document.getElementById('shopping-cart-line-item-status') || document.getElementById('CartDrawer-LineItemStatus');

    this.currentItemCount = Array.from(this.querySelectorAll('[name="updates[]"]'))
      .reduce((total, quantityInput) => total + parseInt(quantityInput.value), 0);

    this.addEventListener('change', this.onChange.bind(this));
  }

  onChange(event) {
    !event.target.closest('.baojiadanForm') && this.updateQuantity(event.target.dataset.index, event.target.value, document.activeElement.getAttribute('name'));
  }

  getSectionsToRender() { // FIX: SECTION RENDERING API最大sections参数数量为5
    if(document.querySelector("header-v5")) {
      return [
        {
          id: 'main-cart-items',
          section: document.getElementById('main-cart-items')?.dataset?.id,
          selector: '.js-contents',
        },
        {
          id: 'main-cart-footer',
          section: document.getElementById('main-cart-footer')?.dataset?.id,
          selector: '.js-contents',
        },
        {
          id: 'cart-icon-v5-menu-main',
          section: 'header-v5-main',
          selector: '.header-actions--cart'
        },
        {
          id: 'cart-icon-v5-menu-top',
          section: 'header-v5',
          selector: '#cart-icon-v5-menu-top'
        }
      ]; 
    } else {
      return [
        {
          id: 'main-cart-items',
          section: document.getElementById('main-cart-items')?.dataset?.id,
          selector: '.js-contents',
        },
        {
          id: 'cart-icon-bubble',
          section: 'cart-icon-bubble',
          selector: '.shopify-section',
        },
        {
          id: 'main-cart-footer',
          section: document.getElementById('main-cart-footer')?.dataset?.id,
          selector: '.js-contents',
        }
      ];
    }
  }

  updateQuantity(line, quantity, name) {
    this.enableLoading(line);

    const body = JSON.stringify({
      line,
      quantity: Number(quantity),
      sections: this.getSectionsToRender().map((section) => section.section || section.id),
      sections_url: window.location.pathname
    });

    fetch(`${routes.cart_change_url}`, {...fetchConfig(), ...{ body }})
      .then((response) => {
        return response.text();
      })
      .then((state) => {
        let parsedState = {};
        try {
          parsedState = JSON.parse(state);
        } catch (error) {
          console.error('[cart] 解析购物车接口响应失败', error, state);
        }

        // FIX(接口 422 页面无提示): Shopify 在可售库存不足/超出限购时返回 422，
        // 响应体形如 { status: 422, message, description }，既没有 error 也没有 errors，
        // 原逻辑识别不到，会继续按成功分支渲染（此时没有 sections），
        // 表现为「数量被服务端改写，页面金额却不变」且看不到任何提示。
        const errorMessage = this.getCartErrorMessage(parsedState);

        if (errorMessage) {
          this.handleCartError(line, errorMessage);
          return;
        }

        this.classList.toggle('is-empty', parsedState.item_count === 0);
        const cartDrawerWrapper = document.querySelector('cart-drawer');
        const cartFooter = document.getElementById('main-cart-footer');

        if (cartFooter) cartFooter.classList.toggle('is-empty', parsedState.item_count === 0);
        if (cartDrawerWrapper) cartDrawerWrapper.classList.toggle('is-empty', parsedState.item_count === 0);

        // 渲染接口返回的分片
        const localSections = this.getSectionsToRender().filter((section) => section.id && document.getElementById(section.id));
        const renderedCount = this.renderSections(parsedState.sections);

        // 接口没回传分片（或只回传了部分）时主动补拉一次，
        // 避免出现「数量变了但行金额/小计没变」的情况
        if (renderedCount < localSections.length) {
          this.refreshCartSections();
        }

        this.updateLiveRegions(line, parsedState.item_count);
        const lineItem = document.getElementById(`CartItem-${line}`) || document.getElementById(`CartDrawer-Item-${line}`);
        if (lineItem && name && lineItem.querySelector(`[name="${name}"]`)) {
          cartDrawerWrapper ? trapFocus(cartDrawerWrapper, lineItem.querySelector(`[name="${name}"]`)) : lineItem.querySelector(`[name="${name}"]`).focus();
        } else if (parsedState.item_count === 0 && cartDrawerWrapper) {
          cartDrawerWrapper.querySelector('.drawer__inner-empty') && cartDrawerWrapper.querySelector('.drawer__close') && trapFocus(cartDrawerWrapper.querySelector('.drawer__inner-empty'), cartDrawerWrapper.querySelector('.drawer__close'))
        } else if (document.querySelector('.cart-item') && cartDrawerWrapper) {
          document.querySelector('.cart-item__name') && trapFocus(cartDrawerWrapper, document.querySelector('.cart-item__name'))
        }
        this.disableLoading();

        setTimeout(() => {
          // 1. 获取所有源购物车数量元素
          const sourceItems = document.querySelectorAll(
            "#cart-icon-bubble .cart-count-bubble span, #cart-icon-v5-menu-top .cart-count-bubble span"
          );
          
          // 2. 获取目标展示元素
          const targetBubbles = document.querySelectorAll(
            ".m-header-icon .jackery-icon-gouwuche .cart-count-bubble"
          );

          sourceItems.forEach((element, index) => {
            const cartItemCount = element.textContent.trim();
            const target = targetBubbles[index];

            if (!target) return; // 安全检查，防止索引越界

            if (cartItemCount) {
              target.innerHTML = cartItemCount;
              target.style.display = "";
            } else {
              target.style.display = "none";
            }
          });
        }, 100);
      }).catch((e) => {
        console.error('[cart] 更新购物车数量失败', e)
        this.disableLoading();
        // 网络异常等拿不到接口响应，用通用文案兜底提示
        this.showCartError(line, this.getDefaultCartError());
      });
  }

  updateLiveRegions(line, itemCount) {
    if (this.currentItemCount === itemCount) {
      // 数量被服务端保持原值（说明改动没生效）：给出通用数量错误提示
      const quantityElement = document.getElementById(`Quantity-${line}`) || document.getElementById(`Drawer-quantity-${line}`);
      const quantityError = window.pageInfo?.strings?.cartStrings?.quantityError;

      if (quantityElement && quantityError) {
        this.setLineItemError(
          line,
          quantityError.replace('[quantity]', quantityElement.value)
        );
      }
    }

    this.currentItemCount = itemCount;
  }

  /**
   * 解析购物车接口的错误信息
   * 成功响应一定带 item_count；失败响应（HTTP 422）形如 { status, message, description }
   */
  getCartErrorMessage(state) {
    if (!state || typeof state !== 'object') return this.getDefaultCartError();

    const status = Number(state.status) || 0;
    const isErrorResponse = status >= 400 || !('item_count' in state);

    if (!isErrorResponse) return '';

    return this.pickErrorMessage(state) || this.getDefaultCartError();
  }

  pickErrorMessage(state) {
    if (typeof state.description === 'string' && state.description) return state.description;
    if (typeof state.message === 'string' && state.message) return state.message;
    if (typeof state.error === 'string' && state.error) return state.error;

    if (state.error && typeof state.error === 'object') {
      if (state.error.description) return state.error.description;
      if (state.error.message) return state.error.message;
    }

    if (state.errors) {
      if (typeof state.errors === 'string') return state.errors;
      if (Array.isArray(state.errors)) {
        return state.errors
          .map((item) => (typeof item === 'string' ? item : (item && (item.message || item.description)) || ''))
          .filter(Boolean)
          .join(' ');
      }
      if (typeof state.errors === 'object') {
        return Object.keys(state.errors)
          .map((key) => {
            const value = state.errors[key];
            return Array.isArray(value) ? value.join(' ') : value;
          })
          .filter(Boolean)
          .join(' ');
      }
    }

    return '';
  }

  getDefaultCartError() {
    return window.pageInfo?.strings?.cartStrings?.error || '';
  }

  /**
   * 更新数量失败时的统一处理：
   * 1) 弹出提示（BUG1）
   * 2) 重新拉取服务端购物车数据，回填真实数量/行金额/小计（BUG2）
   * 3) 收敛数量输入框与加减按钮状态，阻止继续用非法数量重试（BUG3）
   */
  async handleCartError(line, message) {
    this.disableLoading();
    this.showCartError(line, message);

    const refreshed = await this.refreshCartSections();

    // 重新渲染后行内报错节点会被重建，需要再写一次；同时同步数量控件
    this.setLineItemError(line, message);
    this.restoreQuantityControl(line, !refreshed);
  }

  /** 弹出提示：优先用全局 toast，不可用时降级为页面内提示 */
  showCartError(line, message) {
    if (!message) return;

    try {
      if (typeof window.pushErrorMessage === 'function') {
        window.pushErrorMessage(message);
      }
    } catch (error) {
      console.error('[cart] 弹出提示失败', error);
    }

    this.setLineItemError(line, message);
  }

  /** 写入行内错误提示（购物车页/购物车抽屉），并同步无障碍播报 */
  setLineItemError(line, message) {
    if (!message) return;

    let applied = false;
    document
      .querySelectorAll(`#Line-item-error-${line}, #CartDrawer-LineItemError-${line}`)
      .forEach((container) => {
        const errorTextElement = container.querySelector('.cart-item__error-text');
        if (!errorTextElement) return;

        errorTextElement.textContent = message;
        container.classList.add('is-visible');
        applied = true;
      });

    // 兜底：找不到行内提示位时，仍写到页面级错误位
    if (!applied) {
      const cartErrors = document.getElementById('cart-errors') || document.getElementById('CartDrawer-CartErrors');
      if (cartErrors) cartErrors.textContent = message;
    }

    const liveRegion = document.getElementById('cart-live-region-text') || document.getElementById('CartDrawer-LiveRegionText');
    if (liveRegion) liveRegion.textContent = message;
  }

  /**
   * 让数量输入框回到服务端真实状态
   * @param {boolean} revertValue 是否把输入值回滚到上一次渲染值
   */
  restoreQuantityControl(line, revertValue = false) {
    const input = document.getElementById(`Quantity-${line}`) || document.getElementById(`Drawer-quantity-${line}`);
    if (!input) return;

    if (revertValue) {
      const renderedValue = input.getAttribute('value');
      if (renderedValue !== null && Number(input.value) !== Number(renderedValue)) {
        input.value = renderedValue;
      }
    }

    // 输入框的 max 由模板按「购买上限/可售库存」渲染，这里同步加减按钮可用状态
    const quantityInput = input.closest('quantity-input');
    if (quantityInput && typeof quantityInput.updateButtonStatus === 'function') {
      quantityInput.updateButtonStatus();
    }
  }

  /**
   * 渲染 Section Rendering API 返回的分片
   * 注意：拿不到分片时必须跳过，不能把原有内容置空（历史 bug：接口报错时购物车内容被清空）
   * @returns {number} 实际渲染的分片数量
   */
  renderSections(sections) {
    if (!sections || typeof sections !== 'object') return 0;
    let renderedCount = 0;
    this.getSectionsToRender().forEach((section) => {
      if (!section.id) return;
      const container = document.getElementById(section.id);

      if (!container) return;
      const innerHTML = this.getSectionInnerHTML(sections[section.section || section.id], section.selector);
      if (innerHTML === null) return;

      const elementToReplace = (section.selector && container.querySelector(section.selector)) || container;
      elementToReplace.innerHTML = innerHTML;
      renderedCount += 1;
      if(section.id === 'main-cart-footer') { // FIX: 积分抵扣app render
        if(document.querySelector("#main-cart-footer .jky-point-discount-cart-tips")) {
          document.querySelector("#main-cart-footer .jky-point-discount-cart-tips").remove()
        }
      }
    });

    return renderedCount;
  }

  /** 主动拉取当前页面的分片并渲染，用于错误后回填服务端真实数据 */
  async refreshCartSections() {
    const sectionsToRender = this.getSectionsToRender()
      .filter((section) => section.id && document.getElementById(section.id));

    if (!sectionsToRender.length) return false;

    const sectionKeys = [...new Set(sectionsToRender.map((section) => section.section || section.id))];

    try {
      const response = await fetch(`${location.pathname}?sections=${sectionKeys.join(',')}`, {
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return false;

      return this.renderSections(await response.json()) > 0;
    } catch (error) {
      console.error('[cart] 拉取购物车分片失败', error);
      return false;
    }
  }

  getSectionInnerHTML(html, selector) {
    if(!html) return null

    try {
      const section = new DOMParser().parseFromString(html, 'text/html').querySelector(selector);
      return section ? section.innerHTML : null;
    } catch (error) {
      console.error('[cart] 解析分片失败', error);
      return null;
    }
  }

  enableLoading(line) {
    const mainCartItems = document.getElementById('main-cart-items') || document.getElementById('CartDrawer-CartItems');
    mainCartItems?.classList.add('cart__items--disabled');

    const cartItemElements = this.querySelectorAll(`#CartItem-${line} .loading-overlay`);
    const cartDrawerItemElements = this.querySelectorAll(`#CartDrawer-Item-${line} .loading-overlay`);
    const cartGlobalOverlayElements = this.querySelectorAll('.cart-loading-overlay');

    [...cartItemElements, ...cartDrawerItemElements, ...cartGlobalOverlayElements].forEach((overlay) => overlay.classList.remove('hidden'));

    document.activeElement.blur();
    this.lineItemStatusElement?.setAttribute('aria-hidden', false);
  }

  disableLoading() {
    const mainCartItems = document.getElementById('main-cart-items') || document.getElementById('CartDrawer-CartItems');
    mainCartItems?.classList.remove('cart__items--disabled');
    this.querySelectorAll('.loading-overlay').forEach((overlay) => overlay.classList.add('hidden'));
  }

  async updateDom() {
    return this.refreshCartSections();
  }
}

if (!customElements.get('cart-note')) {
  customElements.define('cart-note', class CartNote extends HTMLElement {
    constructor() {
      super();

      this.addEventListener('change', debounce((event) => {
        const body = JSON.stringify({ note: event.target.value });
        fetch(`${routes.cart_update_url}`, {...fetchConfig(), ...{ body }});
      }, 300))
    }
  });
};

class CartDrawer extends HTMLElement {
  constructor() {
    super();
  }

  connectedCallback() {
    this.addEventListener('keyup', (evt) => evt.code === 'Escape' && this.close());
    this.setHeaderCartIconAccessibility();
    setTimeout(() => {
      this.querySelector('#CartDrawer-Overlay').addEventListener('click', this.close.bind(this));
    }, 4000);
  }

  setHeaderCartIconAccessibility() {
    const cartLinks = document.querySelectorAll('#cart-icon-bubble, #cart-icon-v5-menu-top, #cart-icon-v5-menu-main');
    if (cartLinks.length) {
      cartLinks.forEach((cartLink) => {
        cartLink.setAttribute('role', 'button');
        cartLink.setAttribute('aria-haspopup', 'dialog');
        cartLink.setAttribute('aria-label', 'cart');

        cartLink.addEventListener('click', (event) => {
          event.preventDefault();
          this.open(cartLink);
        });

        cartLink.addEventListener('keydown', (event) => {
          // V4 原生按钮由浏览器触发 click，避免重复打开；V5 保持原逻辑。
          if (cartLink.matches('button') && cartLink.closest('#shopify-section-header-new')) return;
          if (event.code.toUpperCase() === 'SPACE' || (event.key === 'Enter' && !cartLink.matches('a[href]'))) {
            event.preventDefault();
            this.open(cartLink);
          }
        });
      });
    }
  }

  open(triggeredBy) {
    if (triggeredBy) this.setActiveElement(triggeredBy);
    const cartDrawerNote = this.querySelector('[id^="Details-"] summary');
    if (cartDrawerNote && !cartDrawerNote.hasAttribute('role')) this.setSummaryAccessibility(cartDrawerNote);
    // here the animation doesn't seem to always get triggered. A timeout seem to help
    setTimeout(() => {this.classList.add('animate', 'active')});

    this.addEventListener('transitionend', () => {
      let containerToTrapFocusOn = this.classList.contains('is-empty') ? this.querySelector('.drawer__inner-empty') : document.getElementById('CartDrawer');
      const focusElement = this.querySelector('.drawer__inner') || this.querySelector('.drawer__close');

      // fix: product form addtocart first
      containerToTrapFocusOn = containerToTrapFocusOn ? containerToTrapFocusOn : document.getElementById('CartDrawer')
      containerToTrapFocusOn && trapFocus(containerToTrapFocusOn, focusElement);
    }, { once: true });

    // 兼容 Shopify Upcart 插件
    const { upcartCartEnabled } = document.body.dataset
    if (upcartCartEnabled !== 'true') {
      // 设置 内容区域 宽度，防止 页面闪烁
      jkyUtils?.disablePageScroll?.();
    }
  }

  close() {
    this.classList.remove('active');
    // V4 关闭购物车后解除焦点限制，并返回原入口。
    if (this.activeElement?.closest('#shopify-section-header-new')) {
      removeTrapFocus(this.activeElement);
    }
    // 恢复 内容区域 宽度
    jkyUtils?.enablePageScroll?.();
  }

  setSummaryAccessibility(cartDrawerNote) {
    cartDrawerNote.setAttribute('role', 'button');
    cartDrawerNote.setAttribute('aria-expanded', 'false');

    if(cartDrawerNote.nextElementSibling.getAttribute('id')) {
      cartDrawerNote.setAttribute('aria-controls', cartDrawerNote.nextElementSibling.id);
    }

    cartDrawerNote.addEventListener('click', (event) => {
      event.currentTarget.setAttribute('aria-expanded', !event.currentTarget.closest('details').hasAttribute('open'));
    });

    cartDrawerNote.parentElement.addEventListener('keyup', onKeyUpEscape);
  }

  async fetchWithRetry(url, options = {}, retries = 3) {
    try {
      const response = await fetch(url, options);
      if (!response.ok && response.status >= 500 && retries > 0) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response;
    } catch (error) {
      if (retries > 0) {
        const delay = 1000 * Math.pow(2, 3 - retries);
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.fetchWithRetry(url, options, retries - 1);
      }
      throw error;
    }
  }

  async renderContents(parsedState) {
    this.querySelector('.drawer__inner').classList.contains('is-empty') && this.querySelector('.drawer__inner').classList.remove('is-empty');
    this.productId = parsedState.id;
    // fix no sections
    if (!parsedState?.items?.sections) {
      try {
        let sections = await this.fetchWithRetry(`${location.pathname}?sections=${this.getSectionsToRender().map(section => section.id)}`)
        const res = await sections.json()
        parsedState.sections = res
      } catch (error) {
        console.error('Failed to fetch cart sections after retries:', error);
      }


      // let sections = await fetch(`${location.pathname}?sections=${this.getSectionsToRender().map(section => section.id)}`)
      // const res = await sections.json()
      // parsedState.sections = res
    }

    this.getSectionsToRender().forEach((section => {
      const sectionElement = section.selector ? document.querySelector(section.selector) : document.getElementById(section.id);
      if(!sectionElement) return

      // 拿不到分片时跳过，避免把已经渲染好的内容清空
      const sectionHTML = parsedState.sections?.[section.id];
      if(!sectionHTML) return

      sectionElement.innerHTML = this.getSectionInnerHTML(sectionHTML, section.selector);

      if(sectionElement.querySelector('cart-drawer-items') && !sectionElement.querySelector('cart-drawer-items').classList.contains('is-empty')) {
        sectionElement.parentElement.classList.remove('is-empty');
      }


      setTimeout(() => {
        // 1. 处理主站 Header 购物车数量
        const mainSource = document.querySelector("#cart-icon-bubble .cart-count-bubble span");
        const mainTarget = document.querySelector(".m-header-icon .jackery-icon-gouwuche .cart-count-bubble");
        
        if (mainSource && mainTarget) {
          const count = mainSource.textContent.trim();
          if (count) mainTarget.innerHTML = count;
        }

        // 2. 处理 V5 版本 Announce Bar 购物车数量
        const v5Source = document.querySelector("#cart-icon-v5-menu-top .cart-count-bubble span");
        const v5Target = document.querySelector(".v5-header-announce .cart-count-bubble");

        if (v5Source && v5Target) {
          const count = v5Source.textContent.trim();
          if (count) v5Target.innerHTML = count;
        }
      }, 100);
    }));

    setTimeout(() => {
      this.querySelector('#CartDrawer-Overlay').addEventListener('click', this.close.bind(this));
      this.open();
    });
  }

  getSectionInnerHTML(html, selector = '.shopify-section') {
      console.log("getSectionInnerHTML===0")

    if(!html) return ''

    try {
      if(location.pathname.includes('/cart') && selector === "#main-cart-footer__js-contents") {
        document.querySelector(selector).querySelector(".totals__subtotal-value").textContent = new DOMParser().parseFromString(html, 'text/html').querySelector(".cart__footer .cart__blocks").getAttribute("data-totals__subtotal");
        // FIX POINT DISCOUNT APP
        if(document.querySelector("#main-cart-footer .jky-point-discount-cart-tips")) {
          document.querySelector("#main-cart-footer .jky-point-discount-cart-tips").remove()
        }
      }
    } catch (error) {
      console.warn("getSectionInnerHTML:", error)
    }


    return new DOMParser()
      ?.parseFromString(html, 'text/html')
      ?.querySelector(selector).innerHTML || '';
  }

  getSectionsToRender() { // 动态更新节点   FIX: SECTION RENDERING API最大sections参数数量为5
    if(document.querySelector("header-v5")) {
      return [
        {
          id: 'cart-drawer',
          selector: '#CartDrawer'
        },
        {
          id: 'header-v5',
          section: 'header-v5',
          selector: '#cart-icon-v5-menu-top'
        },
        {
          id: 'header-v5-main',
          section: 'header-v5-main',
          selector: '.header-actions--cart'
        }
      ];
    } else {
      return [
        {
          id: 'cart-drawer',
          selector: '#CartDrawer'
        },
        {
          id: 'cart-icon-bubble'
        }
      ];
    }
  }

  getSectionDOM(html, selector = '.shopify-section') {
    return new DOMParser()
      .parseFromString(html, 'text/html')
      .querySelector(selector);
  }

  setActiveElement(element) {
    this.activeElement = element;
  }
}
class CartDrawerItems extends CartItems {
  getSectionsToRender() {
    return [
      {
        id: 'CartDrawer',
        section: 'cart-drawer',
        selector: '.drawer__inner'
      },
      {
        id: 'cart-icon-bubble',
        section: 'cart-icon-bubble',
        selector: '.shopify-section'
      },
      {
        id: 'cart-icon-v5-menu-top',
        section: 'header-v5',
        selector: '#cart-icon-v5-menu-top'
      },
      {
        id: 'cart-icon-v5-menu-main',
        section: 'header-v5-main',
        selector: '.header-actions--cart'
      }
    ];
  }
}

customElements.define('cart-items', CartItems);
customElements.define('cart-drawer', CartDrawer);
customElements.define('cart-drawer-items', CartDrawerItems);
