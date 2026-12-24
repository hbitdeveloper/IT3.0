if (!customElements.get('v5-collection-know-more')) {
  class V5CollectionKnowMore extends HTMLElement {
    constructor() {
      super();
      this.viewSize = 3;
      this.blocksSize = 0;
      this.swiper = null;
      this.intersectionObserver = null;
      this.hoverAbortController = null;
      this.handleLinkClick = this.handleLinkClick.bind(this);
      this.handleVideoPlay = this.handleVideoPlay.bind(this);
      this.handleSlideMouseEnter = this.handleSlideMouseEnter.bind(this);
      this.handleSlideMouseLeave = this.handleSlideMouseLeave.bind(this);
      this.handleMbFullGridChange = this.handleMbFullGridChange.bind(this);
    }

    connectedCallback() {
      this.viewSize = parseInt(this.getAttribute('data-view-size') || '3', 10);
      this.blocksSize = parseInt(this.getAttribute('data-blocks-size') || '0', 10);
      this.swiperElement = this.querySelector('.swiper');
      this.navs = this.querySelector('.mfj-navs');
      this.titleText = this.querySelector('.title')?.textContent.trim() || '';
      this.mbFullGrid = this.hasAttribute('data-mb-full-grid');
      this.pcMediaQuery = window.matchMedia('(min-width: 1024px)');

      this.initEventListeners();
      this.initHoverPlay();

      if (this.mbFullGrid) {
        this.pcMediaQuery.addEventListener('change', this.handleMbFullGridChange);
        if (!this.pcMediaQuery.matches) return;
      }

      this.observeWhenVisible();
    }

    disconnectedCallback() {
      this.removeEventListener('click', this.handleLinkClick);
      this.removeEventListener('play', this.handleVideoPlay, true);

      if (this.hoverAbortController) {
        this.hoverAbortController.abort();
        this.hoverAbortController = null;
      }

      if (this.intersectionObserver) {
        this.intersectionObserver.disconnect();
        this.intersectionObserver = null;
      }

      if (this.pcMediaQuery) {
        this.pcMediaQuery.removeEventListener('change', this.handleMbFullGridChange);
      }

      this.destroySwiper();
    }

    isMbFullGridActive() {
      return this.mbFullGrid && this.pcMediaQuery && !this.pcMediaQuery.matches;
    }

    handleMbFullGridChange() {
      if (!this.mbFullGrid) return;

      if (this.isMbFullGridActive()) {
        this.destroySwiper();
        return;
      }

      this.observeWhenVisible();
    }

    destroySwiper() {
      if (this._handleResize) {
        window.removeEventListener('resize', this._handleResize);
        this._handleResize = null;
      }

      if (this._updateProgress) {
        window.removeEventListener('resize', this._updateProgress);
        this._updateProgress = null;
      }

      if (this.swiper) {
        this.swiper.destroy(true, true);
        this.swiper = null;
      }

      this.classList.remove('is-swiper-ready');
    }

    observeWhenVisible() {
      if (this.isMbFullGridActive()) return;
      if (!this.swiperElement || this.swiper || this.intersectionObserver) return;

      this.intersectionObserver = new IntersectionObserver((entries) => {
        if (!entries[0]?.isIntersecting) return;

        this.initSwiper();
        this.intersectionObserver.disconnect();
        this.intersectionObserver = null;
      }, {
        rootMargin: '200px 0px',
      });

      this.intersectionObserver.observe(this);
    }

    initSwiper() {
      if (this.isMbFullGridActive()) return;
      if (!this.swiperElement || this.swiper) return;

      const nextEl = this.querySelector('[data-mfj-next]');
      const prevEl = this.querySelector('[data-mfj-prev]');
      const progressEl = this.querySelector('[data-mfj-progress]');
      const progressBarEl = this.querySelector('[data-mfj-progress-bar]');
      const prevBtnLabel = prevEl?.getAttribute('aria-label') || 'Previous slide';
      const nextBtnLabel = nextEl?.getAttribute('aria-label') || 'Next slide';
      const carouselLabel = this.titleText || 'Carousel';

      // 兼容旧组件：有 data-view-size / data-blocks-size 时沿用旧逻辑（图片组件）
      // 无这两个属性时走新逻辑（视频组件）
      const hasLegacySizing = this.viewSize > 0 && this.blocksSize > 0;

      const options = {
        slidesPerView: 'auto',
        spaceBetween: 16,
        a11y: {
          prevSlideMessage: prevBtnLabel,
          nextSlideMessage: nextBtnLabel,
          paginationBulletMessage: 'Go to slide {{index}}',
          containerMessage: carouselLabel,
          containerRoleDescriptionMessage: 'carousel',
          slideRole: 'group',
        },
        breakpoints: {
          750: {
            spaceBetween: 32,
          },
          1024: hasLegacySizing ? {
            slidesPerView: this.viewSize,
            spaceBetween: 24,
          } : {
            spaceBetween: 24,
          },
        },
        loop: false,
        lazy: {
          loadPrevNext: true,
          loadOnTransitionStart: true,
          loadPrevNextAmount: 2,
        },
      };

      let overflow = false;
      if (hasLegacySizing) {
        // 旧组件逻辑：block 数 > view_size 时启用手势
        overflow = this.blocksSize > this.viewSize;
      } else {
        // 新组件逻辑：以版心宽度（1320）为参考判断溢出
        const gap = window.innerWidth >= 1024 ? 24 : (window.innerWidth >= 750 ? 32 : 16);
        const slides = Array.from(this.swiperElement.querySelectorAll('.swiper-slide'));
        const totalWidth = slides.reduce((sum, el) => sum + el.offsetWidth, 0) + gap * Math.max(slides.length - 1, 0);
        const referenceWidth = window.innerWidth >= 1024 ? 1320 : this.swiperElement.clientWidth;
        overflow = slides.length > 1 && totalWidth > referenceWidth + 1;
      }

      if (overflow) {
        if (nextEl && prevEl) {
          options.navigation = { nextEl, prevEl };
        }
        if (hasLegacySizing) {
          options.loop = true;
        }
        this.navs?.classList.add('lg:flex');
      }

      // 新组件（视频）PC 端首卡通过 wrapper CSS padding-left 对齐版心，
      // Swiper 不会把 CSS padding 计入可滚动宽度，需用 slidesOffsetAfter 补偿
      if (!hasLegacySizing && window.innerWidth >= 1024) {
        const wrapper = this.swiperElement.querySelector('.swiper-wrapper');
        if (wrapper) {
          const wrapperPaddingLeft = parseFloat(getComputedStyle(wrapper).paddingLeft) || 0;
          if (wrapperPaddingLeft > 0) {
            options.slidesOffsetAfter = wrapperPaddingLeft;
          }
        }
      }

      this.swiper = new Swiper(this.swiperElement, options);

      // Swiper 初始化后给宿主加 .is-swiper-ready 标记；
      // CSS @media (max-width: 1023.98px) 据此去掉 1rem 左边距、改 wrapper padding-left、首卡 20px 右边距
      // 仅 M 端非全铺模式下需要标记，全铺模式不创建 swiper，分支不会进入
      this.classList.add('is-swiper-ready');

      // 新组件：视口变化时重新计算 slidesOffsetAfter
      if (!hasLegacySizing) {
        this._handleResize = () => {
          if (!this.swiper) return;
          const wrapper = this.swiperElement.querySelector('.swiper-wrapper');
          const wrapperPaddingLeft = wrapper && window.innerWidth >= 1024
            ? parseFloat(getComputedStyle(wrapper).paddingLeft) || 0
            : 0;
          this.swiper.params.slidesOffsetAfter = wrapperPaddingLeft;
          this.swiper.update();
        };
        window.addEventListener('resize', this._handleResize);

        // 新组件：进度条
        if (overflow && progressEl && progressBarEl) {
          this.progressEl = progressEl;
          this.progressBarEl = progressBarEl;
          const updateProgress = () => {
            if (!this.swiper || !this.progressBarEl) return;
            const maxTranslate = this.swiper.virtualSize - this.swiper.width;
            const progress = maxTranslate > 0
              ? Math.min(Math.max(-this.swiper.translate / maxTranslate, 0), 1)
              : 0;
            this.progressBarEl.style.width = (progress * 100) + '%';
          };
          this.swiper.on('setTranslate', updateProgress);
          this.swiper.on('transitionStart', updateProgress);
          this.swiper.on('transitionEnd', updateProgress);
          this.swiper.on('afterInit', updateProgress);
          window.addEventListener('resize', updateProgress);
          this._updateProgress = updateProgress;
        }
      }
    }

    initEventListeners() {
      this.removeEventListener('click', this.handleLinkClick);
      this.addEventListener('click', this.handleLinkClick);

      this.removeEventListener('play', this.handleVideoPlay, true);
      this.addEventListener('play', this.handleVideoPlay, true);
    }

    // 鼠标悬浮视频卡片自动播放（仅支持 hover 的设备，触屏端不生效）
    initHoverPlay() {
      if (this.hoverAbortController || !window.matchMedia('(hover: hover)').matches) return;
      if (!this.querySelector('viewport-video, viewport-youtube')) return;

      this.hoverAbortController = new AbortController();
      const { signal } = this.hoverAbortController;

      this.querySelectorAll('.swiper-slide').forEach((slide) => {
        if (!slide.querySelector('viewport-video, viewport-youtube')) return;

        slide.addEventListener('mouseenter', this.handleSlideMouseEnter, { signal });
        slide.addEventListener('mouseleave', this.handleSlideMouseLeave, { signal });
      });
    }

    // PC/MB 各渲染一份视频节点（.video-box 通过 lg: 类切换显隐），只取当前可见的
    getVisibleVideo(slide) {
      const videos = slide.querySelectorAll('viewport-video, viewport-youtube');
      for (const video of videos) {
        const box = video.closest('.video-box');
        if (box && box.offsetParent !== null) return video;
      }
      return null;
    }

    handleSlideMouseEnter(e) {
      const slide = e.currentTarget;
      const video = this.getVisibleVideo(slide);
      if (!video) return;

      slide.classList.add('is-video-hovering');

      const media = video.querySelector('video');
      if (media && media.hasAttribute('controls')) {
        media.setAttribute('data-hover-controls', '');
        media.removeAttribute('controls');
      }

      if (typeof video.play === 'function') video.play();
    }

    handleSlideMouseLeave(e) {
      const slide = e.currentTarget;
      const video = this.getVisibleVideo(slide);
      slide.classList.remove('is-video-hovering');
      if (!video) return;

      if (typeof video.pause === 'function') video.pause();
      if (typeof video.togglePlayButton === 'function') video.togglePlayButton('show');

      const placeholder = video.querySelector('.video-placeholder');
      if (placeholder) placeholder.style.display = '';

      const media = video.querySelector('video');
      if (media) {
        if (media.hasAttribute('data-hover-controls')) {
          media.setAttribute('controls', '');
          media.removeAttribute('data-hover-controls');
        }
        try { media.currentTime = 0; } catch (_) { /* ignore */ }
      }
    }

    handleVideoPlay(e) {
      const currentVideo = e.target?.closest ? e.target.closest('viewport-video, viewport-youtube') : null;
      if (!currentVideo || !this.contains(currentVideo)) return;

      this.querySelectorAll('viewport-video, viewport-youtube').forEach((video) => {
        if (video === currentVideo) return;
        video.togglePlayButton && video.togglePlayButton('show');
        video.pause && video.pause();
      });
    }

    handleLinkClick(e) {
      // 兼容通用按钮组：jds-button 内部通过 shadow DOM 渲染 <a>，事件 target 会 retarget 到宿主元素
      const link = e.target.closest('a') || e.target.closest('jds-button[href]');
      if (!link || !this.contains(link)) return;

      e.stopPropagation();

      const slide = link.closest('.swiper-slide');
      // 兼容卡片内的通用文本组：V-标题组件输出 .heading / .mb_heading
      const subTitle = slide?.querySelector('.sub-title')?.textContent.trim()
        || slide?.querySelector('.blocks-content-heading .heading')?.textContent.trim()
        || '';
      const href = link.getAttribute('href') || '';

      const eventParameters = {
        module: this.titleText,
        position: subTitle,
        button_name: link.textContent.trim(),
        link: href ? new URL(href, window.location.origin).href : '',
      };

      if (typeof gaPushDataLayer === 'function') {
        gaPushDataLayer('5.0_categories_collection_user_clicks', eventParameters);
      }
    }
  }

  customElements.define('v5-collection-know-more', V5CollectionKnowMore);
}

// ========== Video Dialog（全局，供 v5-collection-know-more-video 内卡片触发） ==========

function initButtonGroupVideoDialog(event) {
  const { id, node } = event.detail || {};
  const debugVideoDialog = new URLSearchParams(window.location.search).has('debug-video-dialog');
  const logVideoDialog = (...args) => {
    if (debugVideoDialog) console.log('[video-dialog][listener]', ...args);
  };
  logVideoDialog('event received', { id, node });
  if (!id || !node) {
    logVideoDialog('stop: missing event detail');
    return;
  }

  const container = node.closest?.('.km-card-content');
  if (!container) {
    logVideoDialog('stop: cannot resolve .km-card-content', {
      nodeTag: node.tagName,
      nodeId: node.id,
      nodeParent: node.parentElement,
    });
    return;
  }

  const isPc = window.innerWidth >= 1024;
  const template = container?.querySelector(isPc ? 'template[pc-video]' : 'template[mb-video]')
    || container?.querySelector('template[pc-video]')
    || container?.querySelector('template[mb-video]');
  logVideoDialog('resolved source', {
    isPc,
    container,
    template,
    pcTemplate: Boolean(container?.querySelector('template[pc-video]')),
    mbTemplate: Boolean(container?.querySelector('template[mb-video]')),
  });
  if (!template) {
    logVideoDialog('stop: card has no dialog video template', {
      expected: isPc ? 'template[pc-video]' : 'template[mb-video]',
      dialogRatio: container.dataset.videoDialogRatio,
      dialogMuted: container.dataset.videoDialogMuted,
      containerHtml: container.outerHTML.slice(0, 1000),
    });
    return;
  }

  let dialog = document.querySelector(`jds-dialog#${id}`);
  if (!dialog) {
    dialog = document.createElement('jds-dialog');
    dialog.id = id;
    dialog.setAttribute('size', 'large');
    dialog.setAttribute('style', '--jds-dialog-index: 20000;');
    document.body.appendChild(dialog);
  }

  if (!dialog.shadowRoot) {
    customElements.whenDefined('jds-dialog').then(() => initButtonGroupVideoDialog(event));
    return;
  }

  const ratio = container.dataset.videoDialogRatio || '16_9';
  const muted = container.dataset.videoDialogMuted === 'true';
  logVideoDialog('open dialog', { dialogId: id, ratio, muted });
  dialog.classList.add(
    'v5-know-more-video-dialog',
    `pc_ratio_${ratio}`,
    `mb_ratio_${ratio}`
  );

  if (!dialog.shadowRoot.querySelector('.close-button')) {
    const close = document.createElement('jds-icon');
    close.setAttribute('class', 'close-button');
    close.setAttribute('name', 'close-line');
    close.setAttribute('part', 'close-button');
    dialog.shadowRoot.appendChild(close);
    close.addEventListener('click', () => {
      dialog.removeAttribute('open');
      const media = dialog.shadowRoot?.querySelector('.content-wrap')?.querySelector('video, iframe');
      if (!media) return;

      if (media.tagName === 'VIDEO') {
        media.pause();
        media.currentTime = 0;
        media.muted = muted;
      } else if (media.tagName === 'IFRAME' && media.contentWindow) {
        media.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'mute', args: [] }), '*');
        media.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*');
      }
    });
  }

  let content = dialog.shadowRoot.querySelector('.content-wrap');
  if (!content) {
    content = document.createElement('div');
    content.setAttribute('class', 'content-wrap');
    content.setAttribute('part', 'content-wrap');
    dialog.shadowRoot.appendChild(content);
  }
  content.innerHTML = '';

  const media = template.content.firstElementChild.cloneNode(true);
  content.appendChild(media);
  dialog.setAttribute('open', true);

  if (media.tagName === 'VIDEO') {
    media.currentTime = 0;
    media.muted = muted;
    media.play().catch(() => {});
  } else if (media.tagName === 'IFRAME') {
    media.addEventListener('load', () => {
      if (muted && media.contentWindow) {
        media.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'mute', args: [] }), '*');
      }
      media.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
    }, { once: true });
  }
}

// 避免监听器被重复注册
if (!window.__v5CollectionKnowMoreDialogListener) {
  document.addEventListener('jdsButtonOpenDialog', initButtonGroupVideoDialog);
  window.__v5CollectionKnowMoreDialogListener = true;
}

// 视频卡片弹窗按钮：document 级事件委托兜底。
// 主题编辑器重渲染 section 后，按钮组件的内联 module script 不会重新执行，
// 新按钮会丢失 click 绑定；捕获阶段拦截以避免与内联脚本重复派发。
if (!window.__v5CollectionKnowMoreCardClickDelegated) {
  document.addEventListener(
    'click',
    (e) => {
      const block = e.target.closest?.('.km-card-content[data-video-dialog-ratio] .block-btn-and-dialog');
      const btn = block?.querySelector('jds-button');
      if (!block?.id || !btn) return;
      // 智能选购交给独立插件；无视频模板则保留组件原行为
      if (btn.hasAttribute('data-open-v5-help-you-choose-modal')) return;
      if (!block.closest('.km-card-content').querySelector('template[pc-video],template[mb-video]')) return;

      e.stopImmediatePropagation();
      document.dispatchEvent(new CustomEvent('jdsButtonOpenDialog', { detail: { id: block.id, node: btn } }));
    },
    true
  );
  window.__v5CollectionKnowMoreCardClickDelegated = true;
}

// Richtext Dialog（全局逻辑，图片卡片的富文本弹窗）
/**
 * 给单个富文本弹窗触发器绑定点击事件。
 * @param {HTMLElement} trigger [data-richtext-dialog-trigger] 节点
 */
function initRichtextDialogButton(trigger) {
  if (!trigger || trigger.dataset.richtextDialogBound === 'true') return;

  trigger.dataset.richtextDialogBound = 'true';

  trigger.addEventListener('click', () => {
    const dialogId = trigger.dataset.dialogId;
    if (!dialogId) return;

    const title = trigger.dataset.title || '';
    const titleAlign = trigger.dataset.titleAlign || 'left';
    const index = trigger.dataset.index || 10000;
    const template = trigger.querySelector('template[data-richtext-content]');
    if (!template) return;

    // 同一个 block 共用一个弹窗，第二次点击直接复用
    let dialog = document.querySelector(`jds-dialog#${CSS.escape(dialogId)}`);
    if (!dialog) {
      dialog = document.createElement('jds-dialog');
      dialog.id = dialogId;
      dialog.setAttribute('size', 'large');
      dialog.setAttribute('style', `--jds-dialog-title-align: ${titleAlign};--jds-dialog-index: ${index};`);
      document.body.appendChild(dialog);
    }

    // 设置标题（caption）和富文本内容
    if (title) dialog.setAttribute('caption', title);
    dialog.innerHTML = `<div class="jds-rte">${template.innerHTML}</div>`;

    dialog.setAttribute('open', true);
  });
}

// 事件委托：动态插入的触发器也能就地补绑定
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-richtext-dialog-trigger]');
  if (!trigger) return;

  const button = trigger.querySelector('jds-button');
  if (event.target.closest('jds-button') || event.target === button || trigger.contains(event.target)) {
    initRichtextDialogButton(trigger);
  }
});

// 常规时机：DOM 解析完成后统一绑定
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-richtext-dialog-trigger]').forEach((trigger) => initRichtextDialogButton(trigger));
});

// 兜底：defer 脚本可能在 DOMContentLoaded 之后执行
if (document.readyState !== 'loading') {
  document.querySelectorAll('[data-richtext-dialog-trigger]').forEach((trigger) => initRichtextDialogButton(trigger));
}
