/* 商品详情页无障碍适配：补充键盘操作、焦点管理和控件状态，并限制隐藏内容进入 Tab 顺序。 */
(() => {
  if (window.pdpAccessibilityLoaded) return;
  window.pdpAccessibilityLoaded = true;
  const bound = new WeakSet();
  let id = 0;
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const identify = element => element.id || (element.id = `pdp-control-${++id}`);
  const activate = element => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  const button = (element, label) => {
    if (!element.matches('button, a[href], input, summary')) {
      element.setAttribute('role', 'button');
      element.setAttribute('tabindex', '0');
    }
    if (label) element.setAttribute('aria-label', label);
  };
  function keyboard(root, selector) {
    root.addEventListener('keydown', event => {
      if (event.defaultPrevented || !['Enter', ' '].includes(event.key)) return;
      const control = event.target.closest(selector);
      if (!control || event.target !== control || control.matches('button, a[href], input, summary')) return;
      if (control.getAttribute('aria-disabled') === 'true') return;
      event.preventDefault();
      if (!event.repeat) activate(control);
    });
  }
  function observe(root, sync) {
    let pending = false;
    const schedule = () => {
      if (pending) return;
      pending = true;
      queueMicrotask(() => { pending = false; sync(); });
    };
    new MutationObserver(schedule).observe(root, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'open']
    });
    sync();
  }
  function disclosure(trigger, panel, expanded) {
    if (!trigger || !panel) return;
    button(trigger);
    trigger.setAttribute('aria-controls', identify(panel));
    trigger.setAttribute('aria-expanded', String(expanded));
  }

  function bindGallery(gallery) {
    const tabSelector = '.product_gallery-tab_item, .product_gallery-3d-tab_item';
    const arrowSelector = '.product-media__box .swiper-button-prev, .product-media__box .swiper-button-next';
    keyboard(gallery, `${tabSelector}, ${arrowSelector}`);
    gallery.addEventListener('keydown', event => {
      const tab = event.target.closest(tabSelector);
      if (!tab || event.target !== tab || event.defaultPrevented) return;
      const tabs = all(tab.parentElement, ':scope > .product_gallery-tab_item, :scope > .product_gallery-3d-tab_item');
      let index = tabs.indexOf(tab);
      if (event.key === 'ArrowRight') index = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') index = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') index = 0;
      else if (event.key === 'End') index = tabs.length - 1;
      else return;
      event.preventDefault();
      tabs[index].focus({ preventScroll: true });
      activate(tabs[index]);
    });
    observe(gallery, () => {
      for (const tab of all(gallery, tabSelector)) {
        button(tab);
        tab.setAttribute('aria-pressed', String(tab.classList.contains('active')));
      }
      const swiper = gallery.product_gallery;
      if (!swiper || swiper.destroyed) return;
      for (const [index, slide] of [...swiper.slides].entries()) {
        const active = index === swiper.activeIndex;
        if (slide.matches('a[href]')) {
          slide.tabIndex = active ? 0 : -1;
          slide.setAttribute('aria-label', `Enlarge product image ${index + 1}`);
        }
      }
    });
  }

  function bindSpecs(specs) {
    const pdfAction = '.accordion-content--with-pdf .manual-list .z-button-fill-middle';
    keyboard(specs, `.accordion-header, ${pdfAction}`);
    specs.addEventListener('keydown', event => {
      if (event.defaultPrevented || !['Enter', ' '].includes(event.key) ||
          !event.target.matches('.left-icon, .right-icon')) return;
      event.preventDefault();
      const arrow = event.target.querySelector('.icon-arrow-left, .icon-arrow-right');
      if (!event.repeat && arrow) activate(arrow);
    });
    specs.addEventListener('keydown', event => {
      if (event.defaultPrevented || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      const action = event.target.closest(pdfAction);
      if (!action || event.target !== action) return;
      const panel = action.closest('.accordion-content--with-pdf');
      const actions = all(panel, '.manual-list .z-button-fill-middle')
        .filter(control => !control.closest('[hidden]') && control.getClientRects().length > 0);
      const index = actions.indexOf(action);
      if (index < 0) return;
      event.preventDefault();
      const nextIndex = event.key === 'ArrowRight' ? index + 1 : index - 1;
      const next = actions[nextIndex];
      next?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    observe(specs, () => {
      for (const action of all(specs, pdfAction)) {
        const title = action.dataset.title || action.closest('dd')?.querySelector('p')?.textContent.trim();
        button(action, title ? `Download ${title}` : 'Download manual');
      }
      for (const header of all(specs, '.accordion-header')) {
        const panel = header.nextElementSibling;
        if (!panel?.matches('.accordion-content')) continue;
        const icon = header.querySelector('.accordion-close');
        disclosure(header, panel, icon ? icon.classList.contains('active') : getComputedStyle(panel).display !== 'none');
      }
    });
  }

  function bindAccordion(accordion) {
    keyboard(accordion, '.accordion-toggle');
    observe(accordion, () => {
      for (const card of all(accordion, '.accordion-card')) {
        disclosure(card.querySelector('.accordion-toggle'), card.querySelector('.accordion-content'), card.classList.contains('accordion-card-select'));
      }
    });
  }

  function bindPromotion(promotion) {
    keyboard(promotion, '[data-arrow-btn]');
    observe(promotion, () => {
      const trigger = promotion.querySelector('[data-arrow-btn]');
      const panel = promotion.querySelector('.text-promotion-fold-content');
      if (!trigger || !panel) return;
      button(trigger, 'Promotion details');
      disclosure(trigger, panel, parseFloat(panel.style.height) > 0);
    });
  }

  function bindDescription(description) {
    const panel = description.querySelector('.description-content');
    const trigger = description.querySelector('button[data-view-more-text]');
    if (!panel || !trigger) return false;
    trigger.setAttribute('aria-controls', identify(panel));
    const clipped = new Map();
    const sync = () => {
      for (const action of clipped.keys()) if (!panel.contains(action)) clipped.delete(action);
      const expanded = trigger.classList.contains('active');
      trigger.setAttribute('aria-expanded', String(expanded));
      const bottom = panel.getBoundingClientRect().bottom;
      for (const action of all(panel, 'a[href], button, input, select, textarea, [tabindex]')) {
        if (!expanded && action.getBoundingClientRect().bottom > bottom + 1) {
          if (!clipped.has(action)) clipped.set(action, action.getAttribute('tabindex'));
          action.tabIndex = -1;
        } else if (clipped.has(action)) {
          const original = clipped.get(action);
          if (original === null) action.removeAttribute('tabindex');
          else action.setAttribute('tabindex', original);
          clipped.delete(action);
        }
      }
    };
    observe(description, sync);
    new ResizeObserver(sync).observe(panel);
  }

  function bindSticky(sticky) {
    keyboard(sticky, '.disclosure-list-menu li');
    observe(sticky, () => {
      for (const details of all(sticky, 'details')) {
        const summary = details.querySelector('summary');
        if (summary) summary.setAttribute('aria-expanded', String(details.open));
        const list = details.querySelector('.disclosure-list-menu');
        if (!list) continue;
        for (const option of all(list, 'li')) {
          button(option);
          // Sold-out variants can still be selected; stock only restricts purchasing.
          option.removeAttribute('aria-disabled');
          option.tabIndex = 0;
          option.setAttribute('aria-pressed', String(option.classList.contains('active')));
        }
      }
    });
    sticky.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const details = event.target.closest('details[open]');
      if (!details) return;
      event.preventDefault();
      details.open = false;
      details.querySelector('summary')?.focus();
    });
  }

  function bindVideoCarouselTabStops(carousel) {
    const sync = () => {
      for (const slide of all(carousel, '.swiper-slide')) {
        // Keep pointer interaction and automatic playback.
        const active = slide.matches('.swiper-slide-active') ||
          (!carousel.querySelector('.swiper-slide-active') && slide === carousel.querySelector('.swiper-slide'));
        const tabIndex = active && !slide.matches('.swiper-slide-duplicate, [aria-hidden="true"]') ? 0 : -1;
        if (slide.tabIndex !== tabIndex) slide.tabIndex = tabIndex;
        if (!slide.hasAttribute('role')) slide.setAttribute('role', 'group');
        if (!slide.hasAttribute('aria-label')) {
          slide.setAttribute('aria-label', slide.querySelector('.info')?.textContent.trim() || 'Video');
        }
        for (const control of all(slide, '.video-box button, .video-box input, .video-box select, .video-box textarea, .video-box video[controls], .video-box audio[controls], .video-box iframe, .video-box [tabindex]:not(a[href])')) {
          if (control.tabIndex !== -1) control.tabIndex = -1;
        }
      }
      for (const dot of all(carousel, '.slideshow-pagination-item')) {
        if (dot.tabIndex !== -1) dot.tabIndex = -1;
      }
    };
    // YouTube and Swiper insert or update controls after initialization.
    new MutationObserver(sync).observe(carousel, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['tabindex', 'class', 'aria-hidden']
    });
    sync();
  }

  function bindVideo(video) {
    if (video.closest('.v5-video-carousel')) return;
    keyboard(video, '.video-play-btn, .jky-video-poster_button, .video-replay-btn, .video-turn-on-btn, .video-turn-off-btn, .video-turn-pause-btn, .video-turn-play-btn');
    // Loading replaces the poster. Keep keyboard focus on the actual media control.
    video.addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key) || event.repeat ||
          !event.target.matches('.video-play-btn, .jky-video-poster_button')) return;
      const restore = () => {
        const media = video.querySelector('video[controls], iframe');
        if (!media) return;
        media.focus({ preventScroll: true });
        observer.disconnect();
      };
      const observer = new MutationObserver(restore);
      observer.observe(video, { childList: true, subtree: true });
      requestAnimationFrame(restore);
      setTimeout(() => observer.disconnect(), 5000);
    }, true);
  }


  function bindTooltip(tooltip) {
    const target = tooltip.getAttribute('target');
    const trigger = target ? document.getElementById(target) : tooltip.querySelector('[slot="tooltip-trigger"]');
    if (!trigger || typeof tooltip.show !== 'function') return false;
    button(trigger, trigger.getAttribute('aria-label') || 'Price information');
    trigger.addEventListener('focus', () => tooltip.show());
    trigger.addEventListener('blur', () => tooltip.hide());
    trigger.addEventListener('keydown', event => {
      if (!['Escape', 'Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (event.key === 'Escape') tooltip.hide();
      else tooltip.show();
    });
    return true;
  }

  function bindAccessories(accessories) {
    keyboard(accessories, 'h4[data-action="show-modal"]');
    observe(accessories, () => {
      for (const title of all(accessories, 'h4[data-action="show-modal"]')) {
        button(title);
        title.setAttribute('aria-haspopup', 'dialog');
      }
    });
  }

  function bindCalculator(calculator) {
    observe(calculator, () => {
      const input = calculator.querySelector('.power-inp');
      if (!input) return;
      input.setAttribute('aria-invalid', String(!!calculator.querySelector('.input-box.error')));
    });
  }

  function bindComparisonProducts(comparison) {
    keyboard(comparison, '.product-content [compare-add-to-cart]');
    let returnAfterRender = null;
    const triggers = () => all(comparison, '.product-select .select-input');
    const options = item => all(item, '.select-option').filter(option => option.getAttribute('aria-disabled') !== 'true');
    const close = item => {
      item.classList.remove('active');
      item.querySelector('.select-input')?.focus({ preventScroll: true });
    };
    observe(comparison, () => {
      for (const card of all(comparison, '.product-content > div')) {
        const cart = card.querySelector('[compare-add-to-cart]');
        if (!cart) continue;
        const title = card.querySelector('.images img')?.getAttribute('alt') || 'this product';
        button(cart, `Add ${title} to cart`);
      }
      for (const trigger of triggers()) {
        const item = trigger.closest('.select-item');
        if (!menu) continue;
        button(trigger, `Choose comparison product ${trigger.dataset.index}: ${trigger.textContent.trim()}`);
        trigger.setAttribute('aria-haspopup', 'listbox');
        disclosure(trigger, menu, item.classList.contains('active'));
        menu.setAttribute('role', 'listbox');
        menu.setAttribute('aria-label', 'Comparison products');
        for (const option of all(menu, '.select-option')) {
          const disabled = String(option.dataset.sku_id) === String(comparison.variantId);
          option.setAttribute('role', 'option');
          option.tabIndex = item.classList.contains('active') && !disabled ? 0 : -1;
          option.setAttribute('aria-selected', String(option.classList.contains('active')));
          option.setAttribute('aria-disabled', String(disabled));
        }
      }
      if (returnAfterRender && !returnAfterRender.trigger.isConnected) {
        if (document.activeElement === document.body) {
          triggers().find(trigger => trigger.dataset.index === returnAfterRender.index)?.focus({ preventScroll: true });
        }
        returnAfterRender = null;
      }
    });
    comparison.addEventListener('keydown', event => {
      if (event.defaultPrevented) return;
      const trigger = event.target.closest('.product-select .select-input');
      const option = event.target.closest('.product-select .select-option');
      const item = (trigger || option)?.closest('.select-item');
      if (!item || event.target !== (trigger || option)) return;
      if (event.key === 'Escape' && item.classList.contains('active')) {
        event.preventDefault();
        event.stopPropagation();
        close(item);
        return;
      }
      if (trigger) {
        if (!['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (event.repeat) return;
        activate(trigger);
        const enabled = options(item);
        const selected = enabled.find(option => option.classList.contains('active')) || enabled[0];
        selected?.focus({ preventScroll: true });
        selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        return;
      }
      const enabled = options(item);
      const index = enabled.indexOf(option);
      let next;
      if (event.key === 'ArrowDown') next = enabled[(index + 1) % enabled.length];
      else if (event.key === 'ArrowUp') next = enabled[(index + enabled.length - 1) % enabled.length];
      else if (event.key === 'Home') next = enabled[0];
      else if (event.key === 'End') next = enabled[enabled.length - 1];
      else if (['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat && index !== -1) activate(option);
        return;
      } else return;
      event.preventDefault();
      next?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    comparison.addEventListener('click', event => {
      const option = event.target.closest('.product-select .select-option');
      if (!option || document.activeElement !== option) return;
      const item = option.closest('.select-item');
      const trigger = item.querySelector('.select-input');
      returnAfterRender = { trigger, index: trigger.dataset.index };
      close(item);
    }, true);
    comparison.addEventListener('focusout', event => {
      const item = event.target.closest('.product-select .select-item');
      if (item && !item.contains(event.relatedTarget)) item.classList.remove('active');
    });
  }

  function bindComparisonFilter(filter) {
    if (typeof filter.show !== 'function') return false;
    Promise.resolve(filter.updateComplete).then(() => {
      const root = filter.shadowRoot;
      if (!root) return;
      const options = () => all(root, '[role="option"]').filter(option => option.getAttribute('aria-disabled') !== 'true');
      const sync = () => {
        const list = root.querySelector('[role="listbox"]');
        if (list) {
          if (list.tabIndex !== -1) list.tabIndex = -1;
          // Options now receive real DOM focus rather than virtual listbox focus.
          if (list.hasAttribute('aria-activedescendant')) list.removeAttribute('aria-activedescendant');
        }
        for (const option of all(root, '[role="option"]')) {
          const index = filter.open && option.getAttribute('aria-disabled') !== 'true' ? 0 : -1;
          if (option.tabIndex !== index) option.tabIndex = index;
        }
      };
      new MutationObserver(sync).observe(root, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['aria-selected', 'aria-disabled', 'aria-activedescendant']
      });
      sync();
      root.addEventListener('keydown', event => {
        if (event.defaultPrevented) return;
        const trigger = event.target.closest('.trigger');
        const option = event.target.closest('[role="option"]');
        if (event.key === 'Escape' && filter.open) {
          event.preventDefault();
          event.stopPropagation();
          filter.hide();
          root.querySelector('.trigger')?.focus({ preventScroll: true });
          return;
        }
        if (trigger && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          if (event.repeat || ['ArrowDown', 'ArrowUp'].includes(event.key)) return;
          if (filter.open) { filter.hide(); return; }
          filter.show();
          Promise.resolve(filter.updateComplete).then(() => {
            if (!filter.open) return;
            sync();
            const enabled = options();
            const clear = root.querySelector('button[part="clear"]:not(:disabled)');
            (clear || enabled[0])?.focus({ preventScroll: true });
          });
          return;
        }
        if (!option) return;
        const enabled = options();
        const index = enabled.indexOf(option);
        let next;
        if (event.key === 'ArrowDown') next = enabled[(index + 1) % enabled.length];
        else if (event.key === 'ArrowUp') next = enabled[(index + enabled.length - 1) % enabled.length];
        else if (event.key === 'Home') next = enabled[0];
        else if (event.key === 'End') next = enabled[enabled.length - 1];
        else if (['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat && index !== -1) activate(option);
          return;
        } else return; // Native Tab / Shift+Tab follows the option DOM order.
        event.preventDefault();
        event.stopPropagation();
        next?.focus({ preventScroll: true });
        next?.scrollIntoView({ block: 'nearest' });
      }, true);
    });
  }

  function bindPointsLogin(login) {
    let siblingTooltip = null;
    const sync = () => {
      const tooltip = login.querySelector('pdc-tooltip');
      if (!login.matches('a[href], button')) {
        const text = [...login.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        if (text.length) {
          // Preserve the original span's click listener across asynchronous rerenders.
          let action = login.querySelector('button[data-pdp-login-action]');
          if (!action) {
            action = document.createElement('button');
            action.type = 'button';
            action.setAttribute('data-pdp-login-action', '');
            login.insertBefore(action, text[0]);
          }
          for (const node of text) action.appendChild(node);
        }
        login.removeAttribute('tabindex');
        if (login.getAttribute('role') === 'button') login.removeAttribute('role');
      }
      if (tooltip) {
        if (siblingTooltip && siblingTooltip !== tooltip) siblingTooltip.remove();
        tooltip.setAttribute('data-pdp-points-tooltip', '');
        login.after(tooltip);
        siblingTooltip = tooltip;
      }
    };
    sync();
    new MutationObserver(sync).observe(login, { childList: true, subtree: true, characterData: true });
  }

  function bindPointsTooltip(tooltip) {
    const trigger = tooltip.querySelector('.tooltips-handle');
    const content = tooltip.querySelector('.tooltips-content');
    if (!trigger || !content) return false;
    button(trigger, 'Points discount rules');
    if (trigger.matches('img')) trigger.setAttribute('alt', '');
    content.setAttribute('role', 'tooltip');
    trigger.setAttribute('aria-controls', identify(content));
    trigger.setAttribute('aria-describedby', content.id);
    trigger.setAttribute('aria-expanded', 'false');
    const show = open => {
      tooltip.classList.toggle('pdp-tooltip-open', open);
      tooltip.classList.toggle('pdp-tooltip-dismissed', !open);
      trigger.setAttribute('aria-expanded', String(open));
    };
    tooltip.addEventListener('focusout', event => {
      if (!tooltip.contains(event.relatedTarget)) show(false);
    });
    tooltip.addEventListener('mouseenter', () => tooltip.classList.remove('pdp-tooltip-dismissed'));
    tooltip.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        trigger.focus({ preventScroll: true });
        show(false);
      } else if (event.target === trigger && ['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) show(true);
      }
    });
  }

  function bindPdpReviewBadge(badge) {
    const sync = () => {
      const label = badge.querySelector('.jdgm-prev-badge__text')?.textContent.trim();
      button(badge, label ? `See all reviews: ${label}` : 'See all reviews');
      badge.tabIndex = badge.getClientRects().length && getComputedStyle(badge).visibility === 'visible' ? 0 : -1;
      for (const stars of all(badge, '.jdgm-prev-badge__stars')) {
        stars.removeAttribute('role');
        stars.removeAttribute('tabindex');
        stars.setAttribute('aria-hidden', 'true');
      }
    };
    observe(badge, sync);
    new ResizeObserver(sync).observe(badge);
    badge.addEventListener('keydown', event => {
      if (event.target !== badge || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) activate(badge);
    }, true);
  }

  function enhance(root = document) {
    const bindings = [
      ['v5-product-gallery', bindGallery], ['product-specs', bindSpecs],
      ['v5-accordion', bindAccordion], ['app-text-promotion-fold', bindPromotion],
      ['v5-product-description', bindDescription],
      ['jky-v5-sticky-cart', bindSticky],
      ['jky-v5-app-bundled-sale', bindAccessories], ['.pdp-calculator', bindCalculator],
      ['v5-pdp-scene-compare', scene => keyboard(scene, '[compare-add-to-cart]')],
      ['v5-pdp-comparison', bindComparisonProducts],
      ['v5-pdp-comparison jds-filter-select', bindComparisonFilter],
      ['.v5-video-carousel', bindVideoCarouselTabStops],
      ['.point-discount-tips-login', bindPointsLogin],
      ['[data-pdp-points-tooltip], .point-discount-tips-text pdc-tooltip', bindPointsTooltip],
      ['.v5-product-info-wrapper .jdgm-prev-badge', bindPdpReviewBadge],
      ['jky-video, viewport-youtube, viewport-video', bindVideo],
      ['v5-app-membership-price jds-tooltip, v5-app-membership-price-coupon jds-tooltip, variant-fields jds-tooltip', bindTooltip]
    ];
    for (const [selector, bind] of bindings) {
      const elements = all(root, selector);
      if (root instanceof Element && root.matches(selector)) elements.unshift(root);
      for (const element of elements) {
        if (bound.has(element)) continue;
        if (bind(element) !== false) bound.add(element);
      }
    }
    const wrappers = all(root, 'variant-fields .product-form__input');
    if (root instanceof Element && root.matches('variant-fields .product-form__input')) wrappers.push(root);
    for (const wrapper of wrappers) {
      const radio = wrapper.querySelector('input[type="radio"]');
      if (!radio) continue;
      wrapper.setAttribute('role', 'radiogroup');
      wrapper.setAttribute('aria-label', radio.name);
    }
    const claims = all(root, 'v5-app-membership-price [data-member-price-claim]');
    if (root instanceof Element && root.matches('v5-app-membership-price [data-member-price-claim]')) claims.push(root);
    for (const claim of claims) button(claim);
  }
  keyboard(document, 'v5-app-membership-price [data-member-price-claim]');
  function start() {
    enhance();
    // PDP components replace markup after variant selection and asynchronous rendering.
    new MutationObserver(records => {
      for (const record of records) {
        // Points widgets can insert text into an existing login span after its first render.
        const login = record.target.closest?.('.point-discount-tips-login');
        if (login && !bound.has(login)) {
          bindPointsLogin(login);
          bound.add(login);
        }
        for (const node of record.addedNodes) if (node instanceof Element) enhance(node);
      }
    }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
    for (const name of ['v5-product-gallery', 'jds-tooltip', 'jds-filter-select']) customElements.whenDefined(name).then(() => enhance());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
