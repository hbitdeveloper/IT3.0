(() => {
  const configEl = document.getElementById('main-search-v5-config');
  if (!configEl) return;

  let config = {};
  try {
    config = JSON.parse(configEl.textContent || '{}');
  } catch (error) {
    config = {};
  }

  const SELECTORS = {
    grid: '#product-grid',
    resultsList: '.template-search__results-ul',
    counts: '.v5-search-result_counts',
    paginationContainer: '.product-pagination-container',
    categoryItems: '.search-category-item',
    typeInput: 'input[name="type"]',
    recommendList: '.template-search .recommend-search-list',
    searchField: '.template-search .field',
    searchInput: '.template-search .search__input',
    piiWarning: '.template-search .v5-pii-warning',
    pageSearchContainer: '#page-search-container',
    form: '.template-search form.search',
    productData: '[data-product-results-json]'
  };

  const CLASSES = {
    active: 'active',
    skeleton: 'v5-skeleton-container',
    empty: 'v5-search-results_empty',
    hidden: { visibility: 'hidden' },
    visible: { visibility: '' },
    opacity0: { opacity: '0' },
    opacity1: { opacity: '1' }
  };

  const PAGE_SIZE = { product: 6, article: 4, story: 4 };
  const ARTICLE_TAG_ORDER = ['buying advice', 'news', 'emergency', 'lifestyle', 'knowledge'];
  const STORY_SCENARIO_ORDER = ['home backup', 'off-grid living', 'camping', 'rv', 'boating', 'photography', 'aircraft', 'marine'];
  const ENABLE_SORTING = config.enableSorting === true;
  const SEARCH_CHECK_PII_ENABLE = config.searchCheckPiiEnable === true;
  const SEARCH_PII_SENSITIVE_INFO = typeof config.searchPiiSensitiveInfo === 'string' ? config.searchPiiSensitiveInfo : '';
  const PREDICTIVE_SEARCH_ENABLED = config.predictiveSearchEnabled === true;
  const NO_RESULTS_TEMPLATE = typeof config.noResultsTemplate === 'string' ? config.noResultsTemplate : '';
  const TRY_AGAIN_TIPS_TEXT = typeof config.tryAgainTipsText === 'string' ? config.tryAgainTipsText : '';
  const SHOP_NOW_TEXT = typeof config.shopNowText === 'string' ? config.shopNowText : '';
  const READ_THE_STORY_TEXT = typeof config.readTheStoryText === 'string' ? config.readTheStoryText : '';

  window.pageInfo = window.pageInfo || {};
  window.pageInfo.enable_sorting = ENABLE_SORTING;
  window.pageInfo.search_terms = typeof config.searchTerms === 'string' ? config.searchTerms : '';

  const ICONS = {
    leftArrow: `<svg class="v5-icon-left-arrow w-[1.875rem] h-[1.875rem] lg:w-10 lg:h-10" width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect class="icon-bg" x="0.5" y="0.5" width="38" height="38" rx="19" fill="white" fill-opacity="0.5"/><rect x="-0.5" y="0.5" width="38" height="38" rx="19" transform="matrix(-1 0 0 1 38 0)" stroke="black" /><g clip-path="url(#v5-icon-left-arrow-clip)"><path d="M28.5 20.25H16.2578" stroke="#242F20" stroke-width="1.6" /><path d="M19.0078 14L12.7581 20.2498L19.0078 26.4995" stroke="#242F20" stroke-width="1.6" /></g><defs><clipPath id="v5-icon-left-arrow-clip"><rect width="17" height="16" fill="white" transform="matrix(-1 0 0 1 28.5 12)" /></clipPath></defs></svg>`,
    rightArrow: `<svg class="v5-icon-right-arrow w-[1.875rem] h-[1.875rem] lg:w-10 lg:h-10" width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect class="icon-bg" x="0.5" y="0.5" width="38" height="38" rx="19" fill="white" fill-opacity="0.5"/><rect x="0.5" y="0.5" width="38" height="38" rx="19" stroke="black"/><g clip-path="url(#v5-icon-right-arrow-clip)"><path d="M11.5 20.25H23.7422" stroke="#242F20" stroke-width="1.6"/><path d="M20.9922 14L27.2419 20.2498L20.9922 26.4995" stroke="#242F20" stroke-width="1.6"/></g><defs><clipPath id="v5-icon-right-arrow-clip"><rect width="17" height="16" fill="white" transform="translate(11.5 12)"/></clipPath></defs></svg>`
  };

  const state = {
    elements: {},
    currentType: 'product',
    abortController: null,
    storiesData: null,
    storiesPromise: null,
    storyResults: [],
    productResults: [],
    articleResults: [],
    articleCache: {}
  };

  function groupParamsByKey(params = new URLSearchParams(location.search.substring(1))) {
    return [...params.entries()].reduce((acc, [key, val]) => {
      if (acc[key]) acc[key] = Array.isArray(acc[key]) ? [...acc[key], val] : [acc[key], val];
      else acc[key] = val;
      return acc;
    }, {});
  }

  function sanitizeParamsForSensitive(params) {
    const next = { ...(params || {}) };
    next.q = '';
    next.p = 1;
    delete next.page;
    return next;
  }

  function updateURL(params, push = true) {
    const url = new URL(location.href);
    let changed = false;
    Object.entries(params).forEach(([key, val]) => {
      const nextVal = String(val);
      if (url.searchParams.get(key) !== nextVal) {
        url.searchParams.set(key, nextVal);
        changed = true;
      }
    });
    if (!changed) return;
    const nextUrl = url.toString();
    if (push) window.history.pushState({}, '', nextUrl);
    else window.history.replaceState({}, '', nextUrl);
  }

  function cacheElements() {
    state.elements = {
      grid: document.querySelector(SELECTORS.grid),
      resultsList: document.querySelector(SELECTORS.resultsList),
      counts: document.querySelectorAll(SELECTORS.counts),
      categoryItems: document.querySelectorAll(SELECTORS.categoryItems),
      typeInput: document.querySelector(SELECTORS.typeInput),
      recommendList: document.querySelector(SELECTORS.recommendList),
      searchField: document.querySelector(SELECTORS.searchField),
      searchInput: document.querySelector(SELECTORS.searchInput),
      piiWarning: document.querySelector(SELECTORS.piiWarning),
      pageSearchContainer: document.querySelector(SELECTORS.pageSearchContainer),
      form: document.querySelector(SELECTORS.form),
      productData: document.querySelector(SELECTORS.productData)
    };
  }

  function refreshGridElements(root = state.elements.grid || document) {
    const grid = root?.matches?.(SELECTORS.grid) ? root : root?.querySelector?.(SELECTORS.grid);
    if (!grid) return;
    state.elements.grid = grid;
    state.elements.resultsList = grid.querySelector(SELECTORS.resultsList);
    state.elements.productData = grid.querySelector(SELECTORS.productData);
  }

  function readJSONScript(el, fallback = []) {
    if (!el) return fallback;
    try {
      return JSON.parse(el.textContent || '[]');
    } catch (error) {
      return fallback;
    }
  }

  function syncProductResults() {
    const el = document.querySelector(SELECTORS.productData);
    if (el) state.elements.productData = el;
    state.productResults = readJSONScript(el, []);
  }

  const piiValidator = window.JkyPiiValidator ? new window.JkyPiiValidator({ enabled: SEARCH_CHECK_PII_ENABLE }) : null;

  function isSensitiveSearchTerm(searchTerm) {
    if (!SEARCH_CHECK_PII_ENABLE || !piiValidator) return false;
    piiValidator.enabled = SEARCH_CHECK_PII_ENABLE === true;
    return piiValidator.isSensitiveSearchTerm(searchTerm);
  }

  function renderSensitiveState(message = SEARCH_PII_SENSITIVE_INFO) {
    if (!SEARCH_CHECK_PII_ENABLE) return;
    const { piiWarning, pageSearchContainer, counts } = state.elements;
    if (piiWarning) piiWarning.innerHTML = `<div style="padding:0.5rem 0;">${message}</div>`;
    if (pageSearchContainer) pageSearchContainer.style.display = '';
    if (counts) counts.forEach(el => el.style.display = '');
    renderEmptyState();
  }

  function clearSensitiveState() {
    if (!SEARCH_CHECK_PII_ENABLE) return;
    const { piiWarning, pageSearchContainer, counts } = state.elements;
    if (piiWarning) piiWarning.innerHTML = '';
    if (pageSearchContainer) pageSearchContainer.style.display = '';
    if (counts) counts.forEach(el => el.style.display = '');
  }

  function formatCount(num) {
    const count = parseInt(num, 10) || 0;
    return count > 250 ? '250+' : count;
  }

  function ensureCountsTemplate() {
    if (!state.elements.counts) return;
    state.elements.counts.forEach(el => {
      if (!el.dataset.countTemplate) el.dataset.countTemplate = el.innerHTML;
    });
  }

  function showCountsSkeleton() {
    ensureCountsTemplate();
    state.elements.counts.forEach(el => {
      el.innerHTML = '<div class="skeleton w-40 h-6"></div>';
    });
  }

  function setCountsDisplay(displayCount, rawTotal) {
    ensureCountsTemplate();
    state.elements.counts.forEach(el => {
      const template = el.dataset.countTemplate || '';
      if (/\d/.test(template)) el.innerHTML = template.replace(/\d+(\+)?/, String(displayCount));
      else el.textContent = String(displayCount);
      if (rawTotal !== undefined && rawTotal !== null) el.setAttribute('data-total', String(rawTotal));
    });
  }

  function escapeHTML(value = '') {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCurrentSearchTerm() {
    return state.elements.searchInput?.value?.trim() || window.pageInfo?.search_terms || '';
  }

  function getEmptyHTML(term = getCurrentSearchTerm()) {
    const noResultsText = escapeHTML(NO_RESULTS_TEMPLATE).replace('__TERM__', escapeHTML(term || ''));
    return `
      <div class="w-full flex flex-col items-center justify-center gap-y-4 ${CLASSES.empty} py-10 lg:py-36">
        <h2 class="w-full text-black font-semibold text-base lg:text-2xl text-center">${noResultsText}</h2>
        <p class="w-full font-normal text-black text-sm lg:text-xl text-center">${escapeHTML(TRY_AGAIN_TIPS_TEXT)}</p>
      </div>
    `;
  }

  const skeletonTemplates = {
    product: (count) => `
      <div class="${CLASSES.skeleton}">
        ${Array.from({ length: count }, () => `
          <div class="focus-zoom-container flex items-center border-0 border-b border-solid border-[#E8E8E5] gap-x-4 pb-4 lg:gap-x-10 lg:pb-6">
            <div class="skeleton w-20 h-20 lg:w-[10.375rem] lg:h-[10.375rem] shrink-0"></div>
            <div class="flex-1 flex flex-col gap-y-3 lg:gap-y-4">
              <div class="skeleton w-full h-6 lg:w-4/5 lg:h-5"></div>
              <div class="skeleton w-4/5 h-3 lg:w-2/5 lg:h-4"></div>
              <div class="flex items-center justify-between lg:justify-start lg:gap-x-10 lg:h-8">
                <div class="skeleton w-1/2 h-3.5 lg:w-1/5 lg:h-5"></div>
                <div class="skeleton w-1/3 h-3 lg:w-1/5 lg:h-5"></div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `,
    article: (count) => `
      <div class="${CLASSES.skeleton} flex flex-wrap gap-y-4 lg:gap-x-6 lg:gap-y-10">
        ${Array.from({ length: count }, () => `
          <div class="focus-zoom-container flex flex-col justify-between w-full lg:w-[26.5rem] bg-white">
            <div class="skeleton w-full h-[14.25rem] lg:h-[18.75rem]"></div>
            <div class="flex-1 flex flex-col justify-between bg-[#F5F5F3] px-4 py-3 lg:py-5">
              <div class="flex flex-col gap-y-3">
                <div class="skeleton w-4/5 h-5"></div>
                <div class="flex flex-wrap items-center gap-1">
                  <div class="skeleton w-[5.5rem] lg:w-[6.25rem] h-[1.125rem]"></div>
                  <div class="skeleton w-[5.5rem] lg:w-[6.25rem] h-[1.125rem]"></div>
                </div>
              </div>
              <div class="flex justify-between items-center mt-3 lg:mt-5">
                <div class="skeleton w-2/5 lg:w-1/5 h-3.5"></div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `,
    story: (count) => `
      <div class="${CLASSES.skeleton} flex flex-wrap gap-y-4 lg:gap-x-10 lg:gap-y-10">
        ${Array.from({ length: count }, () => `
          <div class="focus-zoom-container flex flex-col w-full px-8 gap-y-4 lg:w-[26.25rem] lg:px-0 lg:gap-y-6">
            <div class="skeleton w-full h-[23.375rem] lg:h-[35rem]"></div>
            <div class="w-full flex flex-col justify-center lg:justify-start pt-3 gap-y-2 lg:pt-4 lg:gap-y-4 border-0 border-t border-primary border-solid">
              <div class="skeleton w-4/5 h-4 lg:h-6"></div>
              <div class="skeleton w-3/5 h-3 lg:h-4"></div>
              <div class="skeleton w-2/5 h-4 lg:h-5"></div>
            </div>
          </div>
        `).join('')}
      </div>
    `
  };

  function getPageSize(type) {
    return PAGE_SIZE[type] || 4;
  }

  function getResultsListClassName(type) {
    const gapYClass = type === 'product' ? 'lg:gap-y-6' : 'lg:gap-y-10';
    const gapXClass = type === 'story' ? 'lg:gap-x-10' : 'lg:gap-x-6';
    return `w-full template-search__results-ul flex flex-wrap gap-y-4 ${gapXClass} lg:justify-between ${gapYClass}`;
  }

  function ensureResultsList(type = state.currentType || 'product') {
    const { grid } = state.elements;
    if (!grid) return null;
    let { resultsList } = state.elements;
    if (!resultsList) {
      const paginationContainer = grid.querySelector(SELECTORS.paginationContainer);
      if (paginationContainer) {
        paginationContainer.insertAdjacentHTML('beforebegin', '<ul></ul>');
        resultsList = paginationContainer.previousElementSibling;
      } else {
        grid.insertAdjacentHTML('beforeend', '<ul></ul>');
        resultsList = grid.lastElementChild;
      }
      state.elements.resultsList = resultsList;
    }
    resultsList.className = getResultsListClassName(type);
    resultsList.setAttribute('role', 'list');
    resultsList.dataset.initialType = type;
    resultsList.dataset.prepaginate = type === 'article' ? 'true' : 'false';
    resultsList.style.visibility = '';
    resultsList.style.display = '';
    return resultsList;
  }

  function getPaginationContainer() {
    const { resultsList, grid } = state.elements;
    const siblingContainer = resultsList?.nextElementSibling;
    if (siblingContainer?.matches?.(SELECTORS.paginationContainer)) return siblingContainer;
    return grid?.querySelector?.(SELECTORS.paginationContainer) || null;
  }

  function clearGridAuxiliaryState() {
    const { grid } = state.elements;
    if (!grid) return;
    getEmptyStateElement()?.remove();
  }

  function getSkeletonContainer() {
    const { grid } = state.elements;
    if (!grid) return null;
    const firstChild = grid.firstElementChild;
    if (firstChild?.classList?.contains(CLASSES.skeleton)) return firstChild;
    return grid.querySelector(`.${CLASSES.skeleton}`);
  }

  function getEmptyStateElement() {
    const { grid } = state.elements;
    if (!grid) return null;
    const firstChild = grid.firstElementChild;
    if (firstChild?.classList?.contains(CLASSES.empty)) return firstChild;
    return grid.querySelector(`.${CLASSES.empty}`);
  }

  function ensureEmptyState() {
    const { grid } = state.elements;
    if (!grid || getEmptyStateElement()) return;
    grid.insertAdjacentHTML('beforeend', getEmptyHTML());
  }

  function showSkeleton(type = 'product') {
    const { grid, resultsList } = state.elements;
    if (!grid) return;
    clearGridAuxiliaryState();
    if (!getSkeletonContainer()) {
      grid.insertAdjacentHTML('afterbegin', skeletonTemplates[type](getPageSize(type)));
    }
    if (resultsList) {
      resultsList.style.visibility = CLASSES.hidden.visibility;
      resultsList.style.display = 'none';
    }
    const paginationContainer = getPaginationContainer();
    if (paginationContainer) paginationContainer.innerHTML = '';
    grid.style.opacity = CLASSES.opacity1.opacity;
  }

  function hideSkeleton() {
    const { grid, resultsList } = state.elements;
    if (!grid) return;
    getSkeletonContainer()?.remove();
    if (resultsList) {
      resultsList.style.visibility = CLASSES.visible.visibility;
      resultsList.style.display = '';
    }
    grid.style.opacity = CLASSES.opacity1.opacity;
  }

  function applyProductImagePriority(resultsList) {
    if (!resultsList) return;
    const productImgs = Array.from(resultsList.querySelectorAll('li[data-product-id] img'));
    productImgs.forEach((imgEl, index) => {
      const shouldPrioritizeImage = index < 6;
      imgEl.setAttribute('loading', shouldPrioritizeImage ? 'eager' : 'lazy');
      imgEl.setAttribute('fetchpriority', shouldPrioritizeImage ? 'high' : 'low');
      imgEl.setAttribute('decoding', shouldPrioritizeImage ? 'sync' : 'async');
    });
  }

  function getPaginationHTML(current, totalPages, makeLinkFn, totalItems) {
    if (totalItems < 1) return '';
    if (totalPages <= 1) return '<div class="pt-8 lg:pt-10"></div>';
    let html = `<div class="pagination-wrapper flex justify-center items-center pt-8 gap-4 lg:pt-10 text-base" data-pagination="v5" data-current-page="${current}" data-total-pages="${totalPages}" data-total-items="${totalItems}"><nav class="pagination py-2 lg:py-3" aria-label="Pagination"><ul class="flex items-center justify-center gap-6 lg:gap-4">`;

    const prevDisabled = current <= 1;
    html += `<li class="flex items-center justify-center"><a class="flex ${prevDisabled ? 'opacity-35 pointer-events-none' : ''}" ${prevDisabled ? 'aria-disabled="true" tabindex="-1"' : `href="${makeLinkFn(current - 1)}"`} aria-label="Previous" data-page="${current - 1}">${ICONS.leftArrow}</a></li>`;

    html += `<li class="block lg:hidden text-base text-[#242F20] font-normal">Page ${current} of ${totalPages}</li>`;

    const itemClass = 'w-[3.75rem] h-[3.75rem] rounded-full flex text-center justify-center items-center cursor-pointer font-semibold text-base';
    const activeClass = 'text-[#242F20]';
    const inactiveClass = 'text-[#A9AAAC] hover:text-[#8A8A8A]';
    const ellipsis = `<li class="hidden lg:block"><span class="${itemClass} text-[#A9AAAC]">...</span></li>`;

    if (totalPages > 5) {
      let start = 2;
      let end = totalPages - 1;
      if (current <= 2) end = Math.min(4, totalPages - 1);
      else if (current >= totalPages - 1) start = Math.max(2, totalPages - 3);
      else {
        start = current - 1;
        end = current + 1;
      }

      html += getPageItem(1, current, makeLinkFn, itemClass, activeClass, inactiveClass);
      if (start > 2) html += ellipsis;
      for (let i = start; i <= end; i++) html += getPageItem(i, current, makeLinkFn, itemClass, activeClass, inactiveClass);
      if (end < totalPages - 1) html += ellipsis;
      html += getPageItem(totalPages, current, makeLinkFn, itemClass, activeClass, inactiveClass);
    } else {
      for (let i = 1; i <= totalPages; i++) html += getPageItem(i, current, makeLinkFn, itemClass, activeClass, inactiveClass);
    }

    const nextDisabled = current >= totalPages;
    html += `<li class="flex items-center justify-center"><a class="flex ${nextDisabled ? 'opacity-35 pointer-events-none' : ''}" ${nextDisabled ? 'aria-disabled="true" tabindex="-1"' : `href="${makeLinkFn(current + 1)}"`} aria-label="Next" data-page="${current + 1}">${ICONS.rightArrow}</a></li>`;

    html += '</ul></nav></div>';
    return html;
  }

  function getPageItem(page, current, makeLinkFn, itemClass, activeClass, inactiveClass) {
    const isCurrent = page === current;
    return `<li class="hidden lg:block"><a ${isCurrent ? 'role="link" aria-disabled="true" aria-current="page"' : `href="${makeLinkFn(page)}"`} class="${itemClass} ${isCurrent ? activeClass : inactiveClass}" data-page="${page}">${page}</a></li>`;
  }

  function renderPagination(current, totalPages, totalItems) {
    const { resultsList } = state.elements;
    if (!resultsList) return;
    let params = groupParamsByKey();
    const makeLink = (page) => {
      params = { ...groupParamsByKey(), p: page };
      delete params.page;
      return `${location.origin}${location.pathname}?${new URLSearchParams(params).toString()}`;
    };

    let container = resultsList.nextElementSibling;
    if (!container?.matches?.(SELECTORS.paginationContainer)) {
      container = null;
    }
    if (!container) {
      resultsList.insertAdjacentHTML('afterend', `<div class="${SELECTORS.paginationContainer.slice(1)}"></div>`);
      container = resultsList.nextElementSibling;
    }
    const existingPagination = container.querySelector('.pagination-wrapper[data-pagination="v5"]');
    if (existingPagination) {
      const currentPage = parseInt(existingPagination.getAttribute('data-current-page') || '0', 10);
      const existingTotalPages = parseInt(existingPagination.getAttribute('data-total-pages') || '0', 10);
      const existingTotalItems = parseInt(existingPagination.getAttribute('data-total-items') || '0', 10);
      if (currentPage === current && existingTotalPages === totalPages && existingTotalItems === totalItems) return;
    }
    container.innerHTML = getPaginationHTML(current, totalPages, makeLink, totalItems);
  }

  function renderEmptyState() {
    const { grid, resultsList } = state.elements;
    if (!grid) return;
    if (resultsList) {
      resultsList.innerHTML = '';
      resultsList.style.display = '';
    }
    const paginationContainer = getPaginationContainer();
    if (paginationContainer) paginationContainer.innerHTML = '';
    clearGridAuxiliaryState();
    ensureEmptyState();
    setCountsDisplay('0', 0);
    hideSkeleton();
  }

  function ensureGridVisible() {
    const { grid, resultsList } = state.elements;
    if (!grid) return;
    grid.style.opacity = CLASSES.opacity1.opacity;
    if (resultsList?.children.length === 0) {
      const paginationContainer = getPaginationContainer();
      if (paginationContainer) paginationContainer.innerHTML = '';
      ensureEmptyState();
    }
  }

  function renderProductCardHTML(product, pageIndex) {
    const shouldPrioritizeImage = pageIndex < 6;
    const title = escapeHTML(product.title || '');
    const featureText = escapeHTML(product.feature_text || '');
    const productUrl = escapeHTML(product.url || '#');
    const PLACEHOLDER_IMAGE = 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/placeholder.png';
    const imgSrc = product.image_url || PLACEHOLDER_IMAGE;
    const imageHtml = `<img class="object-cover focus-zoom w-20 h-20 lg:w-[10.375rem] lg:h-[10.375rem] flex-shrink-0" width="166" height="166" src="${escapeHTML(imgSrc)}" alt="${escapeHTML(product.image_alt || product.title || '')}" loading="${shouldPrioritizeImage ? 'eager' : 'lazy'}" fetchpriority="${shouldPrioritizeImage ? 'high' : 'low'}" decoding="${shouldPrioritizeImage ? 'sync' : 'async'}">`;

    return `
      <li
        class="w-full focus-zoom-container flex items-center border-0 border-b border-solid border-[#E8E8E5] gap-x-4 pb-4 lg:gap-x-10 lg:pb-6"
        data-product-id="${escapeHTML(String(product.id || ''))}"
        data-product-handle="${escapeHTML(product.handle || '')}"
        data-product-available="${product.available === true}"
        data-is-kit="${product.is_kit === true}"
      >
        ${imageHtml}
        <div class="flex-1 flex flex-col gap-y-3 lg:gap-y-4">
          <h2 class="font-semibold text-black/90 line-clamp-2 text-xs lg:text-xl">${title}</h2>
          <p class="text-xs lg:text-base text-black/90">${featureText}</p>
          <div class="w-full flex items-center justify-between lg:justify-start lg:gap-x-10 lg:h-8">
            <div>${product.price_html || ''}</div>
            <a class="flex items-center gap-x-1 lg:gap-x-2 font-semibold text-primary text-xs lg:text-xl" href="${productUrl}">
              ${escapeHTML(SHOP_NOW_TEXT)}
              <svg class="text-primary w-3.5 h-3.5 lg:w-4 lg:h-4" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g clip-path="url(#clip0_4559_7516)">
                  <path d="M-1 9.25H11.2422" stroke="currentColor" stroke-width="1.6"/>
                  <path d="M8.49219 3L14.7419 9.24976L8.49219 15.4995" stroke="currentColor" stroke-width="1.6"/>
                </g>
                <defs>
                  <clipPath id="clip0_4559_7516">
                    <rect width="16" height="16" fill="white"/>
                  </clipPath>
                </defs>
              </svg>
            </a>
          </div>
        </div>
      </li>
    `;
  }

  function renderProductResults(products) {
    const resultsList = ensureResultsList('product');
    if (!resultsList) return hideSkeleton();
    const total = products.length;
    if (total === 0) return renderEmptyState();
    clearGridAuxiliaryState();

    let params = groupParamsByKey();
    let current = parseInt(params.p || '1', 10);
    const pageSize = getPageSize('product');
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    current = Math.max(1, Math.min(current, totalPages));
    const start = (current - 1) * pageSize;
    const pageItems = products.slice(start, start + pageSize);

    const domIds = Array.from(resultsList.children).map(el => el.getAttribute('data-product-id') || '').join(',');
    const newIds = pageItems.map(p => String(p.id || '')).join(',');
    if (domIds === newIds) {
      applyProductImagePriority(resultsList);
      setCountsDisplay(formatCount(total), total);
      renderPagination(current, totalPages, total);
      ensureGridVisible();
      hideSkeleton();
      return;
    }

    resultsList.innerHTML = pageItems.map((product, index) => renderProductCardHTML(product, index)).join('');
    applyProductImagePriority(resultsList);
    setCountsDisplay(formatCount(total), total);
    renderPagination(current, totalPages, total);
    ensureGridVisible();
    hideSkeleton();
  }

  function buildShopifyImageSrcset(imageUrl, widths) {
    const baseUrl = imageUrl.replace(/[?&]width=\d+/g, '').replace(/[?&]$/, '');
    const separator = baseUrl.includes('?') ? '&' : '?';
    return {
      srcset: widths.map(w => `${baseUrl}${separator}width=${w} ${w}w`).join(', '),
      baseUrl,
      separator
    };
  }

  function buildArticleImageHtml(imageUrl, imageAlt, shouldPrioritizeImage) {
    if (!imageUrl)
      return '<div class="w-full h-full bg-[#F5F5F3]" aria-hidden="true"></div>';
    const loadAttrs = shouldPrioritizeImage
      ? ' loading="eager" fetchpriority="high" decoding="sync"'
      : ' loading="lazy" fetchpriority="auto" decoding="async"';
    const pc = buildShopifyImageSrcset(imageUrl, [848, 1272]);
    const mb = buildShopifyImageSrcset(imageUrl, [343, 686, 1029]);
    const tb = buildShopifyImageSrcset(imageUrl, [686, 1372, 2058]);
    const imgSrc = `${pc.baseUrl}${pc.separator}width=848`;
    return `
      <picture class="flex justify-center items-center w-full h-full">
        <source media="(min-width: 1024px)" srcset="${pc.srcset}" sizes="424px">
        <source media="(max-width: 749.98px)" srcset="${mb.srcset}" sizes="100vw">
        <source media="(min-width: 750px) and (max-width: 1023.98px)" srcset="${tb.srcset}" sizes="100vw">
        <img class="object-cover focus-zoom w-full h-full" src="${imgSrc}" alt="${escapeHTML(imageAlt)}" sizes="(min-width: 1024px) 424px, 100vw"${loadAttrs}>
      </picture>`;
  }

  function renderArticleCardHTML(article, pageIndex) {
    const imageUrl = article.image_url || '';
    const imageAlt = article.image_alt || article.title || '';
    const shouldPrioritizeImage = pageIndex < 4;
    const articleUrl = escapeHTML(article.url || '#');
    const title = escapeHTML(article.title || '');
    const tags = (article.tags || [])
      .slice(0, 3)
      .map(tag => `<span class="bg-white text-[#242F20]/90 text-xs lg:text-sm px-1">${escapeHTML(tag)}</span>`)
      .join('');
    const imageHtml = buildArticleImageHtml(imageUrl, imageAlt, shouldPrioritizeImage);
    const publishedHtml = article.published_at_text
      ? `
        <div class="flex justify-between items-center mt-3 lg:mt-5">
          <time class="text-[#242F20] text-sm"${article.published_at_iso ? ` datetime="${escapeHTML(article.published_at_iso)}"` : ''}>${escapeHTML(article.published_at_text)}</time>
        </div>
      `
      : '<div class="flex justify-between items-center mt-3 lg:mt-5" hidden><time class="text-[#242F20] text-sm"></time></div>';

    return `
      <li
        class="focus-zoom-container flex flex-col justify-between w-full lg:w-[26.5rem] bg-white"
        data-article-title="${title}"
        data-article-tags="${escapeHTML((article.tags || []).join(','))}"
        data-article-updated="${escapeHTML(String(article.updated_ts || 0))}"
      >
        <div class="w-full h-[14.25rem] lg:h-[18.75rem] overflow-hidden">
          <a class="flex w-full h-full" href="${articleUrl}">
            ${imageHtml}
          </a>
        </div>
        <div class="flex-1 flex flex-col justify-between bg-[#F5F5F3] px-4 py-3 lg:py-5">
          <div class="flex flex-col gap-y-3">
            <a class="font-semibold text-[#242F20] text-sm lg:text-xl line-clamp-2" href="${articleUrl}">${title}</a>
            <div class="flex flex-wrap items-center gap-1"${tags ? '' : ' hidden'}>${tags}</div>
          </div>
          ${publishedHtml}
        </div>
      </li>
    `;
  }

  function renderArticleResults(articles) {
    const resultsList = ensureResultsList('article');
    if (!resultsList) return hideSkeleton();
    const total = articles.length;
    if (total === 0) return renderEmptyState();
    clearGridAuxiliaryState();

    let params = groupParamsByKey();
    let current = parseInt(params.p || '1', 10);
    const pageSize = getPageSize('article');
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    current = Math.max(1, Math.min(current, totalPages));
    const start = (current - 1) * pageSize;
    const pageItems = articles.slice(start, start + pageSize);
    resultsList.innerHTML = pageItems.map((article, index) => renderArticleCardHTML(article, index)).join('');
    setCountsDisplay(formatCount(total), total);
    renderPagination(current, totalPages, total);
    ensureGridVisible();
    hideSkeleton();
  }

  function paginateDomList(items, type) {
    const resultsList = ensureResultsList(type);
    if (!resultsList) return hideSkeleton();
    resultsList.dataset.prepaginate = 'false';
    const total = items.length;
    if (total === 0) return renderEmptyState();

    let params = groupParamsByKey();
    let current = parseInt(params.p || '1', 10);
    const pageSize = getPageSize(type);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    current = Math.max(1, Math.min(current, totalPages));
    const start = (current - 1) * pageSize;
    const end = current * pageSize;

    items.forEach((el, idx) => {
      el.style.display = idx >= start && idx < end ? '' : 'none';
    });

    renderPagination(current, totalPages, total);
    ensureGridVisible();
    hideSkeleton();
  }

  function processWithoutSorting(type) {
    if (type === 'product') {
      syncProductResults();
      renderProductResults([...state.productResults]);
      return;
    }
    if (type === 'article' && state.articleResults.length > 0) {
      renderArticleResults([...state.articleResults]);
      return;
    }
    const { resultsList } = state.elements;
    if (!resultsList) return hideSkeleton();
    if (type === 'article') {
      const articleChildren = Array.from(resultsList.children).filter(el => el.hasAttribute('data-article-title'));
      if (articleChildren.length === 0) return renderEmptyState();
    }
    const rawTotal = type === 'article'
      ? resultsList.children.length
      : parseInt(state.elements.counts?.[0]?.getAttribute('data-total') || '0', 10);
    setCountsDisplay(formatCount(rawTotal), rawTotal);
    paginateDomList(Array.from(resultsList.children), type);
  }

  function hydrateInitialArticleResults() {
    const resultsList = state.elements.resultsList;
    const total = resultsList?.children.length || 0;
    if (!resultsList || total === 0) return false;

    if (ENABLE_SORTING) sortArticleResults();
    else processWithoutSorting('article');
    return true;
  }

  function sortProductResults() {
    syncProductResults();
    const indexedProducts = state.productResults.map((product, index) => ({ product, index }));
    indexedProducts.sort((a, b) => {
      if ((a.product.sort_match_priority ?? 3) !== (b.product.sort_match_priority ?? 3)) {
        return (a.product.sort_match_priority ?? 3) - (b.product.sort_match_priority ?? 3);
      }
      if (a.product.sort_rank !== b.product.sort_rank) return a.product.sort_rank - b.product.sort_rank;
      return a.index - b.index;
    });
    renderProductResults(indexedProducts.map(item => item.product));
  }

  function sortArticleResults() {
    if (state.articleResults.length > 0) {
      const term = (window.pageInfo?.search_terms || '').trim().toLowerCase();
      const indexedArticles = state.articleResults.map((article, index) => {
        const title = (article.title || '').toLowerCase();
        const tags = Array.isArray(article.tags) ? article.tags.join(',').toLowerCase() : '';
        const updated = parseInt(article.updated_ts || '0', 10);
        const matchLevel = term ? (title.includes(term) ? 0 : tags.includes(term) ? 1 : 2) : 2;
        const tagIdx = ARTICLE_TAG_ORDER.reduce((min, tag, idx) => tags.includes(tag) ? Math.min(min, idx) : min, ARTICLE_TAG_ORDER.length);
        return { article, index, matchLevel, tagIdx, updated };
      });

      indexedArticles.sort((a, b) => {
        if (a.matchLevel !== b.matchLevel) return a.matchLevel - b.matchLevel;
        if (a.tagIdx !== b.tagIdx) return a.tagIdx - b.tagIdx;
        if (a.updated !== b.updated) return b.updated - a.updated;
        return a.index - b.index;
      });

      renderArticleResults(indexedArticles.map(item => item.article));
      return;
    }

    const resultsList = ensureResultsList('article');
    if (!resultsList) return hideSkeleton();
    const term = (window.pageInfo?.search_terms || '').trim().toLowerCase();
    const children = Array.from(resultsList.children);
    const articleItems = children.filter(el => el.hasAttribute('data-article-title')).map((el, index) => {
      const title = (el.getAttribute('data-article-title') || '').toLowerCase();
      const tags = (el.getAttribute('data-article-tags') || '').toLowerCase();
      const updated = parseInt(el.getAttribute('data-article-updated') || '0', 10);
      const matchLevel = term ? (title.includes(term) ? 0 : tags.includes(term) ? 1 : 2) : 2;
      const tagIdx = ARTICLE_TAG_ORDER.reduce((min, tag, idx) => tags.includes(tag) ? Math.min(min, idx) : min, ARTICLE_TAG_ORDER.length);
      return { el, index, matchLevel, tagIdx, updated };
    });
    const otherItems = children.filter(el => !el.hasAttribute('data-article-title'));
    const rawTotal = articleItems.length;
    if (rawTotal === 0) return renderEmptyState();
    setCountsDisplay(formatCount(rawTotal), rawTotal);
    const sortedArticleEls = [...articleItems].sort((a, b) => {
      if (a.matchLevel !== b.matchLevel) return a.matchLevel - b.matchLevel;
      if (a.tagIdx !== b.tagIdx) return a.tagIdx - b.tagIdx;
      if (a.updated !== b.updated) return b.updated - a.updated;
      return a.index - b.index;
    }).map(item => item.el);
    resultsList.replaceChildren(...sortedArticleEls, ...otherItems);
    paginateDomList(Array.from(resultsList.children), 'article');
  }

  function fetchArticleResults(searchTerm, signal) {
    const term = String(searchTerm || '').trim();
    if (!term) return Promise.resolve([]);

    const cacheKey = term.toLowerCase();
    if (Array.isArray(state.articleCache[cacheKey])) {
      return Promise.resolve(state.articleCache[cacheKey]);
    }

    if (!window.routes?.predictive_search_url) {
      return Promise.resolve([]);
    }

    const url = `${window.routes.predictive_search_url}?q=${encodeURIComponent(term)}&${encodeURIComponent('resources[type]')}=article&${encodeURIComponent('resources[limit]')}=250&${encodeURIComponent('resources[options][prefix]')}=last&section_id=predictive-search-v5`;

    return fetch(url, signal ? { signal } : undefined)
      .then(response => {
        if (!response.ok) throw new Error(String(response.status));
        return response.text();
      })
      .then(html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const articleItems = Array.from(doc.querySelectorAll('ul#v5-predictive-search-articles-list > li'));
        const parsedArticles = articleItems.map((item, index) => {
          const link = item.querySelector('a[href]');
          const image = item.querySelector('img');
          const title = item.getAttribute('data-article-title') || link?.querySelector('.predictive-search__item-heading')?.textContent?.trim() || link?.textContent?.trim() || '';
          const url = link?.getAttribute('href') || '';
          const tags = (item.getAttribute('data-article-tags') || '').split(',').map(tag => tag.trim()).filter(Boolean);

          if (!title || !url) return null;

          return {
            title,
            url,
            image_url: item.getAttribute('data-article-image') || image?.getAttribute('src') || '',
            image_alt: item.getAttribute('data-article-image-alt') || image?.getAttribute('alt') || title,
            tags,
            updated_ts: parseInt(item.getAttribute('data-article-updated') || '0', 10) || 0,
            published_at_text: item.getAttribute('data-article-published') || '',
            published_at_iso: item.getAttribute('data-article-published-iso') || '',
            sort_index: index
          };
        }).filter(Boolean);

        state.articleCache[cacheKey] = parsedArticles;
        return parsedArticles;
      });
  }

  function loadArticleResults(searchTerm, signal) {
    return fetchArticleResults(searchTerm, signal)
      .then(articles => {
        state.articleResults = articles;
        if (ENABLE_SORTING) sortArticleResults();
        else processWithoutSorting('article');
        return articles;
      });
  }

  function getStoryImageSrc(imgEl) {
    if (!imgEl) return '';
    const srcset = imgEl.getAttribute('srcset') || imgEl.getAttribute('data-srcset') || '';
    const firstSrcsetItem = srcset.split(',')[0]?.trim().split(' ')[0] || '';
    return imgEl.getAttribute('src') || imgEl.getAttribute('data-src') || firstSrcsetItem;
  }

  function getStorySourceSrc(sourceEl) {
    if (!sourceEl) return '';
    const srcset = sourceEl.getAttribute('srcset') || sourceEl.getAttribute('data-srcset') || '';
    return srcset.split(',')[0]?.trim().split(' ')[0] || '';
  }

  function getStoryPictureSources(card) {
    const pictureEl = card.querySelector('picture');
    const imgEl = card.querySelector('img');
    const sources = pictureEl ? Array.from(pictureEl.querySelectorAll('source')) : [];
    const pcSource = sources.find(source => /min-width:\s*1024px/.test(source.getAttribute('media') || '')) || sources[1] || null;
    const mbSource = sources.find(source => /max-width:\s*1023(?:\.98)?px/.test(source.getAttribute('media') || '')) || sources[0] || null;
    const fallbackImg = getStoryImageSrc(imgEl);
    const sourceFallback = getStorySourceSrc(sources[0] || null);

    return {
      imgPc: getStorySourceSrc(pcSource) || sourceFallback || fallbackImg,
      imgMb: getStorySourceSrc(mbSource) || sourceFallback || fallbackImg
    };
  }

  function getStoryDisplayImage(story) {
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    return isDesktop ? (story.imgPc || story.imgMb || '') : (story.imgMb || story.imgPc || '');
  }

  function parseLegacyStoriesData(doc) {
    return Array.from(doc.querySelectorAll('a.stories-item-card')).map(a => {
      const titleEl = a.querySelector('.gallery-box-text');
      const imgEl = a.querySelector('img');
      const tagEl = a.querySelector('.life-story-tag');
      const descEl = a.querySelector('.hover-overlay p');
      return titleEl ? {
        title: titleEl.textContent.trim(),
        url: a.href,
        imgPc: getStoryImageSrc(imgEl),
        imgMb: getStoryImageSrc(imgEl),
        tag: tagEl?.textContent.trim() || '',
        desc: descEl?.textContent.trim() || ''
      } : null;
    }).filter(Boolean);
  }

  function parseV5StoriesData(doc) {
    return Array.from(doc.querySelectorAll('li.v5-stort-item')).map(card => {
      const titleLink = card.querySelector('div.flex.flex-col.gap-y-5 a[href]');
      const imageLink = card.querySelector('a[href]');
      const descEl = card.querySelector('div.flex.flex-col.gap-y-5 p');
      const tags = Array.from(card.querySelectorAll('div.flex.flex-wrap span'))
        .map(tag => tag.textContent.trim())
        .filter(Boolean);
      const pictureSources = getStoryPictureSources(card);

      return titleLink ? {
        title: titleLink.textContent.trim(),
        url: titleLink.href || imageLink?.href || '',
        imgPc: pictureSources.imgPc,
        imgMb: pictureSources.imgMb,
        tag: tags.join(', '),
        desc: descEl?.textContent?.trim?.() || ''
      } : null;
    }).filter(Boolean);
  }

  function ensureStoriesData() {
    if (state.storiesPromise) return state.storiesPromise;
    const isUsSite = window.pageInfo?.cr === 'US';
    const storiesUrl = '/pages/jackery-stories';
    state.storiesPromise = fetch(storiesUrl)
      .then(res => res.ok ? res.text() : Promise.reject(res.status))
      .then(html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const parsedStories = isUsSite ? parseV5StoriesData(doc) : parseLegacyStoriesData(doc);
        state.storiesData = (!isUsSite || parsedStories.length > 0) ? parsedStories : parseLegacyStoriesData(doc);
      })
      .catch(() => { state.storiesData = []; });
    return state.storiesPromise;
  }

  function renderStoryResults(stories) {
    const resultsList = ensureResultsList('story');
    if (!resultsList) return hideSkeleton();
    const total = stories.length;
    if (total === 0) return renderEmptyState();

    let params = groupParamsByKey();
    let current = parseInt(params.p || '1', 10);
    const pageSize = getPageSize('story');
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    current = Math.max(1, Math.min(current, totalPages));
    const pageItems = stories.slice((current - 1) * pageSize, current * pageSize);

    let html = '';
    pageItems.forEach((story) => {
      const storyUrl = escapeHTML(story.url || '#');
      const storyTitle = escapeHTML(story.title || '');
      const storyDesc = escapeHTML(story.desc || '');
      const storyImg = escapeHTML(getStoryDisplayImage(story));
      const storyTags = (story.tag || '').split(',').map(tag => tag.trim()).filter(Boolean).map(tag => `<span class="font-semibold text-[#242F20] lg:text-base px-2 py-1.5 lg:py-0.5 bg-white">${escapeHTML(tag)}</span>`).join('');
      html += `
        <li class="focus-zoom-container flex flex-col w-full px-8 gap-y-4 lg:w-[26.25rem] lg:px-0 lg:gap-y-6">
          <a class="flex relative w-full h-[23.375rem] lg:h-[35rem] overflow-hidden" href="${storyUrl}">
            ${storyImg ? `<img class="object-cover focus-zoom w-full h-full" src="${storyImg}" alt="${storyTitle}" width="420" height="560" loading="lazy" decoding="async">` : ''}
            ${storyTags ? `<div class="absolute top-2 left-2 lg:top-5 lg:left-5 flex flex-wrap gap-2">${storyTags}</div>` : ''}
          </a>
          <div class="w-full flex-1 flex flex-col justify-between pt-3 gap-y-2 lg:pt-4 lg:gap-y-4 border-0 border-t border-primary border-solid">
            <div class="flex flex-col gap-y-2 lg:gap-y-4">
              <h2 class="line-clamp-2 font-semibold text-[#242F20] text-base text-center lg:text-left lg:text-2xl">${storyTitle}</h2>
              ${storyDesc ? `<p class="line-clamp-2 text-[#5C5C5C] text-xs text-center lg:text-left lg:text-base">${storyDesc}</p>` : ''}
            </div>
            <a class="flex items-center font-semibold text-primary text-base justify-center h-[1.875rem] gap-x-1 lg:justify-start lg:text-xl lg:h-8 lg:gap-x-2" href="${storyUrl}">
              ${escapeHTML(READ_THE_STORY_TEXT)}
              <svg class="text-primary w-3.5 h-3.5 lg:w-4 lg:h-4" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g clip-path="url(#clip0_4559_7516)">
                  <path d="M-1 9.25H11.2422" stroke="currentColor" stroke-width="1.6"/>
                  <path d="M8.49219 3L14.7419 9.24976L8.49219 15.4995" stroke="currentColor" stroke-width="1.6"/>
                </g>
                <defs>
                  <clipPath id="clip0_4559_7516"><rect width="16" height="16" fill="white"/></clipPath>
                </defs>
              </svg>
            </a>
          </div>
        </li>`;
    });

    resultsList.innerHTML = html;
    setCountsDisplay(formatCount(total), total);
    renderPagination(current, totalPages, total);
    ensureGridVisible();
    hideSkeleton();
  }

  function renderStoryList() {
    const currentTerms = (window.pageInfo?.search_terms || '').trim();
    if (!currentTerms) return renderEmptyState();
    showSkeleton('story');
    ensureStoriesData().then(() => {
      const term = currentTerms.toLowerCase();
      const matched = state.storiesData.filter(story => !term || story.title.toLowerCase().includes(term) || story.desc.toLowerCase().includes(term) || story.tag.toLowerCase().includes(term));
      const ordered = matched.map(story => {
        const titleLc = story.title.toLowerCase();
        const descLc = story.desc.toLowerCase();
        const tagLc = story.tag.toLowerCase();
        const matchLevel = term ? (descLc.includes(term) ? 0 : titleLc.includes(term) ? 1 : 2) : 2;
        const tagIndex = STORY_SCENARIO_ORDER.reduce((min, scenario, idx) => tagLc.includes(scenario) ? Math.min(min, idx) : min, STORY_SCENARIO_ORDER.length);
        return { story, matchLevel, tagIndex };
      }).sort((a, b) => a.matchLevel - b.matchLevel || a.tagIndex - b.tagIndex);
      state.storyResults = ordered.map(item => item.story);
      renderStoryResults(state.storyResults);
    });
  }

  function ajaxUpdateSearch(params) {
    const q = typeof params.q === 'string' ? params.q.trim() : '';
    if (!q) {
      renderEmptyState();
      updateURL(params);
      ensureGridVisible();
      return;
    }
    if (isSensitiveSearchTerm(q)) {
      updateURL(sanitizeParamsForSensitive(params));
      renderSensitiveState();
      return;
    }

    if (state.abortController) state.abortController.abort();
    state.abortController = new AbortController();
    const targetType = params.type || groupParamsByKey().type || 'product';
    showSkeleton(targetType);
    window.pageInfo.search_terms = q;

    if (targetType === 'article') {
      delete params.page;
      loadArticleResults(q, state.abortController.signal)
        .then(() => {
          updateURL(params);
          ensureGridVisible();
        })
        .catch(err => {
          if (err.name !== 'AbortError') renderEmptyState();
          hideSkeleton();
        });
      return;
    }

    delete params.page;
    const url = `${location.origin}${location.pathname}?${new URLSearchParams(params).toString()}`;
    fetch(url, { signal: state.abortController.signal })
      .then(res => res.text())
      .then(html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const newGrid = doc.querySelector(SELECTORS.grid);
        const newCountsEl = doc.querySelector(SELECTORS.counts);
        const { grid } = state.elements;
        if (!newGrid || !grid) {
          renderEmptyState();
          updateURL(params);
          return;
        }

        const type = params.type || 'product';
        const nextProductResults = readJSONScript(newGrid.querySelector(SELECTORS.productData), []);
        const nextResultsList = newGrid.querySelector(SELECTORS.resultsList);
        const rawTotal = type === 'product'
          ? (nextProductResults.length || parseInt(newCountsEl?.getAttribute('data-total') || '0', 10) || 0)
          : (parseInt(newCountsEl?.getAttribute('data-total') || '0', 10) || 0);
        const hasResults = type === 'product'
          ? (nextProductResults.length > 0 || Boolean(nextResultsList && nextResultsList.children.length > 0))
          : Boolean(nextResultsList && nextResultsList.children.length > 0);

        grid.style.opacity = CLASSES.opacity0.opacity;
        grid.innerHTML = newGrid.innerHTML;
        refreshGridElements(grid);
        syncProductResults();

        if (!hasResults || rawTotal === 0) {
          renderEmptyState();
        } else if (type === 'product') {
          if (ENABLE_SORTING) sortProductResults();
          else processWithoutSorting('product');
        } else if (type === 'article') {
          setCountsDisplay(formatCount(rawTotal), rawTotal);
          if (ENABLE_SORTING) sortArticleResults();
          else processWithoutSorting('article');
        } else {
          renderEmptyState();
        }

        requestAnimationFrame(() => {
          grid.style.opacity = CLASSES.opacity1.opacity;
          hideSkeleton();
        });

        updateURL(params);
        PageSearchInit();
        ensureGridVisible();
      })
      .catch(err => {
        if (err.name !== 'AbortError') hideSkeleton();
      });
  }

  function PageSearchInit() {
    if (window.__pageSearchListenersInit) return;
    window.__pageSearchListenersInit = true;

    document.addEventListener('click', event => {
      const categoryItem = event.target.closest(SELECTORS.categoryItems);
      if (!categoryItem) return;

      const cate = categoryItem.getAttribute('data-cate');
      if (state.currentType === cate) return;

      const allCategoryItems = document.querySelectorAll(SELECTORS.categoryItems);
      allCategoryItems.forEach(item => item.classList.remove(CLASSES.active));
      categoryItem.classList.add(CLASSES.active);

      const params = groupParamsByKey();
      params.type = cate;
      params.p = 1;
      delete params.page;
      if (state.elements.typeInput) state.elements.typeInput.value = cate;
      state.currentType = cate;
      const q = typeof params.q === 'string' ? params.q.trim() : '';
      if (!q) {
        updateURL(params);
        return renderEmptyState();
      }
      if (isSensitiveSearchTerm(q)) {
        updateURL(sanitizeParamsForSensitive(params));
        return renderSensitiveState();
      }

      showCountsSkeleton();
      if (cate === 'story') {
        updateURL(params);
        renderStoryList();
      } else {
        updateURL(params);
        ajaxUpdateSearch(params);
      }
    });

    document.addEventListener('click', event => {
      const paginationLink = event.target.closest('.pagination-wrapper[data-pagination="v5"] a');
      if (!paginationLink || paginationLink.getAttribute('aria-disabled') === 'true') return;
      event.preventDefault();

      const page = parseInt(paginationLink.getAttribute('data-page') || '1', 10);
      const params = groupParamsByKey();
      const q = typeof params.q === 'string' ? params.q.trim() : '';
      if (q && isSensitiveSearchTerm(q)) {
        updateURL(sanitizeParamsForSensitive(params));
        return renderSensitiveState();
      }
      params.p = page;
      delete params.page;
      updateURL(params);

      if (state.currentType === 'story') {
        renderStoryResults(state.storyResults);
      } else if (state.currentType === 'product') {
        if (ENABLE_SORTING) sortProductResults();
        else processWithoutSorting('product');
      } else if (state.currentType === 'article') {
        if (ENABLE_SORTING) sortArticleResults();
        else processWithoutSorting('article');
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function renderRecommendList() {
    const dataEl = document.getElementById('recommend-search-data');
    if (!dataEl || !state.elements.recommendList) return;
    const websiteRecommendSearch = JSON.parse(dataEl.textContent);
    const listHtml = websiteRecommendSearch.list.map(item => `<li class="predictive-search__list-item"><a class="predictive-search__item" href="${item.link}">${item.title}</a></li>`).join('');
    state.elements.recommendList.innerHTML = `
      <h2 class="v5-predictive-search__heading">${websiteRecommendSearch.title}</h2>
      <ul class="predictive-search__results-list">${listHtml}</ul>
    `;
    recommendListEvent();
  }

  function recommendListEvent() {
    const { searchField, recommendList, searchInput, form } = state.elements;
    if (!searchField || !recommendList || !searchInput) return;

    const showList = () => {
      searchField.classList.add('show-recommend');
      recommendList.style.display = 'block';
    };
    const hideList = () => {
      searchField.classList.remove('show-recommend');
      recommendList.style.display = 'none';
    };

    ['focus', 'input'].forEach(evt => searchInput.addEventListener(evt, () => {
      const current = searchInput.value.trim();
      if (current && isSensitiveSearchTerm(current)) renderSensitiveState();
      else clearSensitiveState();
      current === '' ? showList() : hideList();
    }));

    document.addEventListener('click', event => {
      const targetEl = PREDICTIVE_SEARCH_ENABLED ? document.querySelector('v5-predictive-search') : form;
      if (targetEl && !targetEl.contains(event.target)) hideList();
    });

    recommendList.querySelectorAll('a').forEach(link => link.addEventListener('click', event => {
      event.stopPropagation();
      searchInput.value = link.textContent.trim();
      clearSensitiveState();
      searchInput.focus();
      hideList();
    }));
  }

  function handleInitialLoad() {
    cacheElements();
    refreshGridElements(document);
    syncProductResults();

    const params = groupParamsByKey();
    if (params.page && !params.p) {
      params.p = params.page;
      updateURL(params, false);
    }
    state.currentType = params.type || 'product';
    if (state.elements.typeInput) state.elements.typeInput.value = state.currentType;
    state.elements.categoryItems.forEach(el => {
      el.classList.toggle(CLASSES.active, el.getAttribute('data-cate') === state.currentType);
    });

    const q = typeof params.q === 'string' ? params.q.trim() : '';
    if (!q) return renderEmptyState();
    if (isSensitiveSearchTerm(q)) {
      updateURL(sanitizeParamsForSensitive(params), false);
      return renderSensitiveState();
    }

    if (state.currentType === 'story') {
      showSkeleton('story');
      renderStoryList();
      return;
    }
    if (state.currentType === 'product') {
      if (ENABLE_SORTING) sortProductResults();
      else processWithoutSorting('product');
      return;
    }
    if (state.currentType === 'article') {
      if (hydrateInitialArticleResults()) return;
      showSkeleton('article');
      loadArticleResults(q)
        .catch(() => {
          if (state.elements.resultsList?.children.length > 0) {
            if (ENABLE_SORTING) sortArticleResults();
            else processWithoutSorting('article');
          } else {
            renderEmptyState();
          }
        });
      return;
    }
    hideSkeleton();
  }

  handleInitialLoad();
  PageSearchInit();
  renderRecommendList();

  if (state.elements.form) {
    state.elements.form.addEventListener('submit', event => {
      if (state.elements.typeInput) state.elements.typeInput.value = state.currentType || 'product';
      const term = state.elements.searchInput?.value?.trim() || '';
      if (term && isSensitiveSearchTerm(term)) {
        event.preventDefault();
        updateURL(sanitizeParamsForSensitive(groupParamsByKey()), false);
        renderSensitiveState();
        return;
      }
      clearSensitiveState();
    });
  }
})();
