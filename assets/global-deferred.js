/* Gloal events - start */
function initSmoothScroll() {
  document.addEventListener("click", function (event) {
    const flag = event.target.matches("[data-anchor]");
    if (!flag) return;
    event.preventDefault();
    const anchor = event.target.getAttribute("data-anchor");
    if (!anchor) return;
    const targetSection = document.querySelector(`[anchor-target="${anchor}"]`);
    if (!targetSection) return;
    const headerHeight = parseFloat(getCSSNumber(document.body, "--jky-header-h") || getCSSNumber(document.documentElement, "--jky-header-h")) || 0;
    const targetPosition = window.getAbsoluteTop(targetSection) - headerHeight;
    window.scrollTo({ top: targetPosition, behavior: "smooth" });
  }, { passive: false });
}

// 初始化hash锚点滚动
function initHashScroll() {
  // 处理hash变化的函数
  const handleHashChange = () => {
    // 获取url中的锚点值
    const hash = window.location.hash.slice(1) || new URLSearchParams(location.search).get('hash');
    if (!hash) return;
    // 如果存在锚点值,触发相应的点击事件
    const targetSection = document.querySelector(`[anchor-target="${hash}"]`);
    if (!targetSection) return;
    // 等待--jky-header-h属性加载完成
    const waitForHeaderHeight = () => {
      return new Promise((resolve) => {
        const checkHeaderHeight = () => {
          const headerHeight = parseFloat(getCSSNumber(document.body, "--jky-header-h") || getCSSNumber(document.documentElement, "--jky-header-h")) || 0;
          if (headerHeight) {
            resolve(headerHeight);
          } else {
            setTimeout(checkHeaderHeight, 100);
          }
        };
        checkHeaderHeight();
      });
    };
    // 等待属性加载后再执行滚动
    waitForHeaderHeight().then(headerHeight => {
      const targetPosition = getAbsoluteTop(targetSection) - headerHeight;
      window.scrollTo({
        top: targetPosition,
        behavior: "smooth"
      });
    });
  };

  // 初始执行一次
  handleHashChange();

  // 监听hash变化
  window.addEventListener('hashchange', handleHashChange);
}

document.addEventListener("DOMContentLoaded", function () {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => {
      initHashScroll();
      initSmoothScroll();
    });
  } else {
    // fallback
    setTimeout(() => {
      initHashScroll();
      initSmoothScroll();
    }, 1000);
  }
})

/* Gloal events - end */


// 横向平滑地滚动内容
function scrollContentXSmoothly(target, parent, options = {}) {
  // 默认滑动时间为 300 毫秒
  const { duration = 300, animate } = options;
  parent = parent || target.parentElement;

  // 缓动函数,用于计算当前滚动位置
  const easing = animate || ((t, b, c, d) => {
    t /= d / 2;
    if (t < 1) return (c / 2) * t * t + b;
    t--;
    return (-c / 2) * (t * (t - 2) - 1) + b;
  });

  // 获取父容器当前的滚动位置
  const startScrollLeft = parent.scrollLeft;
  const scrollLeft = target.offsetLeft + (target.offsetWidth / 2) - (parent.offsetWidth / 2);
  const targetScrollLeft = scrollLeft - startScrollLeft;
  // 记录动画开始时间
  let startTime = null;

  const smoothScroll = (currentTime) => {
    // 如果是第一次执行,记录开始时间
    if (!startTime) startTime = currentTime;
    // 计算已经经过的时间
    const elapsedTime = currentTime - startTime;
    // 计算当前滚动位置，并更新
    parent.scrollLeft = easing(elapsedTime, startScrollLeft, targetScrollLeft, duration);
    // 如果滚动未完成,继续下一帧动画
    if (elapsedTime < duration) requestAnimationFrame(smoothScroll);
  };

  requestAnimationFrame(smoothScroll);
}

/* ga Function - start */
function handleGaEvents(doc = document.body) {
  const boundEventTypes = new Set();

  // 常量定义
  const SELECTORS = {
    gaElement: '[data-ga-event][data-ga-action]'
  };
  const ATTRS = {
    event: 'data-ga-event',
    action: 'data-ga-action',
    params: 'data-ga-params-',
    href: 'data-href'
  };

  /* -------------------------
   * 事件绑定逻辑
   * ------------------------- */
  function bindEvent(eventType) {
    if (boundEventTypes.has(eventType)) return;
    boundEventTypes.add(eventType);

    doc.addEventListener(eventType, handleEvent, {
      passive: true,
      capture: true
    });
  }

  function handleEvent(evt) {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => processEvent(evt));
    } else {
      setTimeout(() => processEvent(evt), 0);
    }
  }

  function processEvent(evt) {
    const target = evt.target.closest(SELECTORS.gaElement);
    if (!target || target.getAttribute(ATTRS.action) !== evt.type || !evt.isTrusted) {
      return;
    }

    evt.stopPropagation();

    const eventName = target.getAttribute(ATTRS.event);
    if (!eventName) return;

    queueMicrotask(() => {
      sendGaEvent(eventName, target);
      handleRedirect(target);
    });
  }

  function sendGaEvent(eventName, element) {
    if (!window.dataLayer) return;

    const params = {};
    for (let i = 0; i < element.attributes.length; i++) {
      const attr = element.attributes[i];
      if (attr.name.startsWith(ATTRS.params)) {
        const key = attr.name.slice(ATTRS.params.length);
        params[key] = attr.value;
      }
    }

    try {
      window.dataLayer.push({ event_parameters: null });
      window.dataLayer.push({
        event: 'ga4Event',
        event_name: eventName,
        event_parameters: {
          current_page: window.location.href,
          ...params
        }
      });
    } catch (err) {
      console.warn('[GA] push failed:', err);
    }
  }

  function handleRedirect(element) {
    const url = element.getAttribute(ATTRS.href);
    if (!url) return;

    setTimeout(() => {
      const target = element.getAttribute('target');
      if (target === '_blank') {
        window.open(url, '_blank');
      } else {
        window.location.href = url;
      }
    }, 40);
  }

  /* -------------------------
   * 初始化与批处理
   * ------------------------- */
  function init() {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(initElements, { timeout: 1000 });
    } else {
      setTimeout(initElements, 500);
    }
  }

  function initElements() {
    const elements = doc.querySelectorAll(SELECTORS.gaElement);

    processInBatches(elements, 10, (element) => {
      const eventType = element.getAttribute(ATTRS.action);
      if (eventType) bindEvent(eventType);
    });

  }

  function processInBatches(elements, batchSize, callback) {
    let index = 0;

    function processBatch() {
      const end = Math.min(index + batchSize, elements.length);
      for (; index < end; index++) {
        callback(elements[index]);
      }

      if (index < elements.length) {
        if ('requestIdleCallback' in window) {
          requestIdleCallback(processBatch);
        } else {
          setTimeout(processBatch, 0);
        }
      }
    }

    processBatch();
  }

  /* -------------------------
   * 启动逻辑
   * ------------------------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init(), { once: true, passive: true });
  } else {
    init();
  }

  // 提供停止函数（便于调试或销毁）
  return () => {
    boundEventTypes.clear();
  };
}
/* ga Function - end */
/**
 * 全局懒执行函数
 * @param {string|Element} target - 选择器或 DOM 元素
 * @param {Function} callback - 当目标进入视口时执行的函数
 * @param {Object} options - IntersectionObserver 配置（可选）
 */
function lazyInit(target, callback, options = {}) {
  const defaultOptions = {
    root: null,
    rootMargin: '400px',
    threshold: 0.1
  };

  const config = Object.assign({}, defaultOptions, options);

  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  if (el._lazyInitDone) return;

  let observer = null;

  const cleanup = () => {
    observer && observer.disconnect();
    document.removeEventListener('jky:lazyinit-check', handleTabsReveal);
  };

  const init = () => {
    if (el._lazyInitDone) return;
    el._lazyInitDone = true;
    cleanup();
    callback(el);
  };

  const handleTabsReveal = (event) => {
    const scope = event.detail?.scope;
    if (scope && scope.contains(el)) {
      init();
    }
  };

  observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        init();
        obs.unobserve(el);
      }
    });
  }, config);

  document.addEventListener('jky:lazyinit-check', handleTabsReveal);
  observer.observe(el);
}

// PII校验器
/**
 * 覆盖：美、加、英、德、法、日、荷、西、澳、欧盟
 * 特点：包含即匹配，移除单词边界，只要包含特定国家敏感特征即拦截
 */
/**
 * JkyPiiValidator - 敏感信息（PII）验证类
 * 覆盖：Email, IPv4, 信用卡(Luhn), 手机号, 身份证件 (US/CA, JP, GB, DE, FR, ES, AU, BR)
 */
class JkyPiiValidator {
  constructor(options = {}) {
    const { enabled = true, countryCode } = options || {};
    this.enabled = enabled === true;
    this.countryCode = countryCode;

    // 预编译通用正则
    this.RE_EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
    this.RE_IPV4 = /(?:\d{1,3}\.){3}\d{1,3}/;
    this.RE_NORMALIZE_ZEN = /[０-９Ａ-Ｚａ-ｚ]/g;
    
    // 匹配带区号的手机号强特征：以 + 或 00 开头，后面跟着 10-15 位数字（中间允许有空格、横杠、括号）
    this.RE_INTL_PHONE = /^(?:\+|00)\d[\d\s.()-]{8,18}\d$/;
  }

  getCountryCode() {
    if (this.countryCode) return String(this.countryCode).toUpperCase();
    const info = typeof pageInfo !== 'undefined' ? pageInfo : (typeof window !== 'undefined' ? window.pageInfo : null);
    return (info?.cr || '').toUpperCase();
  }

  normalizeForPiiCheck(value) {
    if (!value) return '';
    return String(value)
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(this.RE_NORMALIZE_ZEN, ch => {
        const code = ch.charCodeAt(0);
        if (code >= 0xFF10 && code <= 0xFF19) return String.fromCharCode(code - 0xFF10 + 0x30);
        if (code >= 0xFF21 && code <= 0xFF3A) return String.fromCharCode(code - 0xFF21 + 0x41);
        if (code >= 0xFF41 && code <= 0xFF5A) return String.fromCharCode(code - 0xFF41 + 0x61);
        return ch;
      })
      .trim();
  }

  isValidLuhn(numberStr) {
    const digits = numberStr.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return false;
    let sum = 0;
    let shouldDouble = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let digit = parseInt(digits.charAt(i), 10);
      if (shouldDouble) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
      shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
  }

  isSensitiveSearchTerm(searchTerm) {
    if (!this.enabled) return false;

    const value = this.normalizeForPiiCheck(searchTerm);
    if (!value) return false;

    // --- 1. 强特征匹配 (Email & IPv4) ---
    if (this.RE_EMAIL.test(value)) return true;
    if (this.RE_IPV4.test(value)) return true;

    // --- 2. 带区号的国际手机号识别 ---
    // 识别如 +44 7911 123456 或 001-541-754-3010
    if (this.RE_INTL_PHONE.test(value)) return true;

    const digits = value.replace(/\D/g, '');

    // --- 3. 长度特征识别（核心拦截逻辑） ---
    // 即使没有 + 号前缀，如果输入的是 10-15 位的纯数字，在搜索场景下大概率是手机号或敏感 ID
    // 排除掉中国 11 位号码（如果你确定完全不需要校验中国，可以保留此段作为通用拦截）
    if (digits.length >= 10 && digits.length <= 15) {
        return true; 
    }

    // --- 4. 国家/地区特定逻辑 ---
    const cr = this.getCountryCode();
    switch (cr) {
      case 'US':
      case 'CA':
        // SSN 格式校验 (9位)
        if (/\d{3}[\s.-]\d{2}[\s.-]\d{4}/.test(value)) return true;
        break;

      case 'GB':
        // 英国 National Insurance 号码
        if (/[A-Z]{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?[A-D]/i.test(value)) return true;
        break;

      case 'ES':
        // 西班牙 DNI 身份证 (8位数字 + 1位校验字母)
        if (/\d{8}[TRWAGMYFPDXBNJZSQVHLCKE]/i.test(value)) return true;
        break;

      case 'FR':
        // 法国 15位 NIR 号
        if (digits.length === 15 && /^[12]/.test(digits)) return true;
        break;
    }

    // --- 5. 银行卡 (Luhn 校验) ---
    if (digits.length >= 13 && digits.length <= 19) {
      if (this.isValidLuhn(digits)) return true;
    }

    // --- 6. IBAN 银行账号 ---
    const cleanValue = value.replace(/\s/g, '').toUpperCase();
    if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(cleanValue)) {
      return true;
    }

    // --- 7. 极端长数字兜底 (16-20位) ---
    if (digits.length > 15 && digits.length <= 20) {
        return true;
    }

    return false;
  }
}

if (typeof window !== 'undefined' && !window.JkyPiiValidator) {
  window.JkyPiiValidator = JkyPiiValidator;
}

/**
 * 异步加载媒体css文件(非阻塞)
 * @param {string} url - css url
 */
function loadMediaCSS(url, callback) {
  let link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  link.media = 'print';

  link.onload = function () {
    this.media = 'all';
    callback && callback();
  };

  link.onerror = function () {
    console.error('Failed to loadCSS: ' + url);
  };

  document.head.appendChild(link);
}

/**
 * 点击拉起zip chat AI弹窗
 * @param {Event} e - 可选的事件对象，用于阻止事件冒泡
 */
function pullZipChat(e) { 

  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }

  // 尝试打开 ZipChat 的函数
  function openZipChat() {
    // 尝试查找 shadow host
    const shadowHost = document.getElementById('zipchat-shadow-host');
    
    if (shadowHost && shadowHost.shadowRoot) {
      const shadowRoot = shadowHost.shadowRoot;
      
      // 优先使用原生 bubbleButton.click() 方法，让 zipChat 自己管理状态
      const bubbleButton = shadowRoot.querySelector('#widget-chat-button, [data-zipchat="bubble"]');
      if (bubbleButton) {
        bubbleButton.click();
        return true;
      }
      
      // 如果找不到 bubbleButton，尝试直接操作样式（兼容性降级）
      const chat_box = document.getElementById('zipchat-iframe') || shadowRoot.getElementById?.('zipchat-iframe') || shadowRoot.querySelector('#zipchat-iframe');
      if (chat_box) {
        chat_box.style.opacity = '1';
        chat_box.style.transform = 'scale(1)';
        chat_box.style.display = 'block';
        chat_box.style.visibility = 'visible';
        return true;
      }
    }

    // 尝试查找普通 DOM 中的按钮
    const chatButton = document.querySelector('[id^="widget-chat-button-"]');
    if (chatButton) {
      chatButton.click();
      return true;
    }

    // 尝试查找聊天容器
    const chatContainer = document.querySelector('[id^="widget-chat-container-"]');
    if (chatContainer) {
      chatContainer.style.display = 'block';
      chatContainer.style.opacity = '1';
      chatContainer.style.visibility = 'visible';
      return true;
    }

    return false;
  }

  // 重试机制
  function tryOpenZipChatWithRetry(maxRetries = 10, delay = 200) {
    let retries = 0;

    function attempt() {
      if (retries >= maxRetries) return;
      if (openZipChat()) return;

      // 失败时才重试
      retries++;
      setTimeout(attempt, delay);
    }

    attempt();
  }

  tryOpenZipChatWithRetry();
}


(function () {
  /**
   * 轮播分页器进度动画
   * @param {*} paginationEl 分页器元素
   * @param {*} autoplay 是否自动播放
   * @param {*} delay 延迟时间
   */
  function swiperAnimatePagination(paginationEl, autoplay, delay) {
    // 仅启用自动轮播时生效
    if (!autoplay) return;

    const paginationItemsLoader = paginationEl.querySelectorAll('.pagination-separator-loader');
    const activePaginationItem = paginationEl.querySelector('.pagination-active');
    const activePaginationItemLoader = activePaginationItem?.querySelector('.pagination-separator-loader');

    // 重置所有进度条为0
    paginationItemsLoader.forEach((loader) => {
      loader.style.cssText = 'transform: scaleX(0); transform-origin: left;';
    });

    // 如果存在激活的进度条，添加过渡动画
    if (activePaginationItemLoader) {
      activePaginationItemLoader.style.transition = `transform ${delay}s linear`;
      // 使用 requestAnimationFrame 确保样式更新
      requestAnimationFrame(() => {
        activePaginationItemLoader.style.transform = 'scaleX(1)';
      });
    }
  }

  // 扩展全局工具
  if (window.Jackery && window.Jackery.Utils) {
    Object.assign(window.Jackery.Utils, {
      swiperAnimatePagination,
      scrollContentXSmoothly,
      lazyInit,
      handleGaEvents,
      pullZipChat
    });
  }
})();

/* JP-only accessibility fixes - start */
if (window.pageInfo?.cr === 'JP') {
/* Judge.me summary accessibility fix - start
 * 作用：避免 role="img" 的评分摘要包含可聚焦链接而产生 nested-interactive。
 */
(function () {
  function fixJudgeMeSummary() {
    document.querySelectorAll('.jdgm-rev-widg__summary-stars[role="img"]').forEach((summary) => {
      if (summary.querySelector('a[href]')) summary.setAttribute('role', 'group');
    });
  }

  fixJudgeMeSummary();
  new MutationObserver(fixJudgeMeSummary).observe(document.body, { childList: true, subtree: true });
})();
/* Judge.me summary accessibility fix - end */

/* Shogun product image link accessibility fix - start
 * 作用：为 Shogun 商品图片链接补充可访问名称，并保证普通图片链接的最小触控高度。
 */
(function () {
  document.querySelectorAll('a.shogun-product-image-url, a.shogun-image-link').forEach((link) => {
    const productName = link.pathname.split('/').filter(Boolean).pop()?.replace(/-/g, ' ');
    const isProductLink = link.classList.contains('shogun-product-image-url');
    const label = isProductLink
      ? `View ${productName || 'product'} details`
      : `View product on ${link.hostname.includes('amzn.to') ? 'Amazon' : 'Rakuten'}`;
    if (!link.getAttribute('aria-label')?.trim()) link.setAttribute('aria-label', label);
    if (!isProductLink) {
      link.style.display = 'inline-block';
      link.style.minHeight = '24px';
    }
  });
})();
/* Shogun product image link accessibility fix - end */

/* Shogun image alt fix - start
 * 作用：为ポータブル電源页面的防灾使用场景图片补充替代文本。
 */
document
  .querySelectorAll('img.shogun-image:not([alt])[src*="75c1cc8d-0667-4d46-8ce4-3d85f88ce86c"]')
  .forEach((image) => image.setAttribute('alt', '防災用品と一緒に収納されたJackeryポータブル電源、拡張バッテリー、ソーラーパネル'));
}
/* Shogun image alt fix - end */
