function initPdpBenefitsAndCoreParams() {
  const root = document.querySelector('.v5-app-pdp-core-params');
  if (!root) return;

  const coreDialog = root.querySelector('.v5-app-pdp-core-params-dialog');
  const coreContent = root.querySelector('.core-params-content');
  const fullBtn = root.querySelector('[data-full-params-btn]');

  /**
  * =========================
  * core params (only when fullBtn exists)
  * =========================
  */
  if (!fullBtn || !coreDialog || !coreContent) return;

  function syncVariantId(variant) {
    const variantId = variant?.id;
    if (!variantId) return;
    fullBtn.dataset.variantId = String(variantId);
  }

  /**
  * =========================
  * cache
  * =========================
  */
  const cache = new Map();

  /**
  * skeleton（避免重复创建）
  */
  const SKELETON = Array.from({ length: 6 })
    .map(() => `
      <div class="w-full flex gap-x-4 lg:gap-x-8 py-4">
        <span class="inline-flex w-2/5 lg:w-1/3 h-5 lg:h-6 skeleton"></span>
        <span class="inline-flex flex-1 h-5 lg:h-6 skeleton"></span>
      </div>
    `)
    .join('');

  /**
  * HTML escape
  */
  const escape = (v = '') =>
    String(v)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');

  /**
  * render
  */
  function render({ type = 'skeleton', data }) {
    if (type === 'skeleton') return SKELETON;

    if (!data?.keySpecs?.length) {
      return `
        <div class="w-full flex items-center justify-center py-[6.75rem] lg:py-[7.5rem]">
          <span class="text-base font-normal text-black/65">
            ${root.dataset.noCoreParamsText || ''}
          </span>
        </div>
      `;
    }

    return data.keySpecs.map(({ key, value }) => `
      <div class="w-full flex flex-col items-start lg:flex-row lg:items-center gap-y-1 py-3 lg:gap-x-8 lg:py-4 border-b border-solid border-[#E8E8E5]">
        <span class="lg:w-1/3 text-sm lg:text-base font-semibold text-[#242F20]">
          ${escape(key)}
        </span>
        <span class="lg:flex-1 text-sm lg:text-base text-black/65">
          ${escape(value)}
        </span>
      </div>
    `).join('');
  }

  /**
  * =========================
  * fetch cache
  * =========================
  */
  async function fetchParams(variantId) {
    if (cache.has(variantId)) return cache.get(variantId);

    const config = fetchConfig('GET');

    const res = await fetch(
      `${pageInfo.api}/osconsumerapi/v1/app-five-comparison/consumer/keyspecs/detail?shopifyShopId=${pageInfo.shopId}&skuId=${variantId}`,
      config
    );

    const json = await res.json();
    const data = json?.data || null;

    cache.set(variantId, data);
    return data;
  }

  /**
  * =========================
  * request idle preload（不影响 LCP）
  * =========================
  */
  function idle(fn) {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(fn, { timeout: 2000 });
    } else {
      setTimeout(fn, 1200);
    }
  }

  idle(() => {
    const id = fullBtn.dataset.variantId;
    if (id) fetchParams(id).catch(() => { });
  });

  document.addEventListener('variantChangeEvent', (e) => {
    syncVariantId(e.detail?.variant);
  });

  /**
  * =========================
  * click core params
  * =========================
  */
  fullBtn.addEventListener('click', async (e) => {
    e.preventDefault();

    const variantId = e.currentTarget.dataset.variantId;

    coreContent.innerHTML = render({ type: 'skeleton' });
    coreDialog?.setAttribute('open', true);

    try {
      const data = await fetchParams(variantId);
      coreContent.innerHTML = render({ type: 'data', data });
    } catch (err) {
      console.error(err);
      coreContent.innerHTML = render({ type: 'data', data: null });
    } finally {
      // 数据埋码
      gaPushDataLayer('products_details_page_user_clicks', {
        product_spu_name: fullBtn.dataset.productSpuName || '',
        module: "Product Parameters", // 固定模块命名Product Parameters
        button_name: fullBtn.textContent,  // 按钮文本名称，根据业务配置的文本呈现
      })
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPdpBenefitsAndCoreParams);
} else {
  initPdpBenefitsAndCoreParams();
}
