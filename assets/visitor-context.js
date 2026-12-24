(function (w, d) {
  if (w.JackeryVisitor) return;

  // Noumena SDK 获取访客标识 vid 的超时时间（毫秒）。
  const SDK_TIMEOUT = 500;
  // 等待访客信息刷新的最长时间（毫秒），超时后使用已有访客标识。
  const REFRESH_TIMEOUT = 700;
  // 初始化时未获取到 vid，等待多久再发起下一次尝试（毫秒）。
  const RETRY_INTERVAL = 500;
  // 每轮初始化的最大尝试次数，包含首次调用。
  const MAX_ATTEMPTS = 10;
  // 标记本模块加入 Klaviyo 队列的 identify 任务，撤回授权时只移除其中尚未执行的任务。
  const queuedIdentifies = new WeakSet();

  let vid = '';
  let pending;
  let reportedVid = '';
  let gtagVid = '';
  let retryTimer;
  let generation = 0;
  // 允许向当前站点和以下 API 来源传递访客标识，动态配置的 API 来源和账号网关由 enrich 单独校验。
  const trustedOrigins = new Set([
    w.location.origin,
    'https://api.myjackery.com',
    'https://api-uat.myjackery.com',
    'https://demo-api.myjackery.com'
  ]);

  // 按来源校验规则分组：订阅和反馈接口仅使用通用白名单，账号接口还允许 demo-gateway.hijackery.cn。
  // 订阅和反馈接口按 pathname 精确匹配，查询参数不参与判断。
  const subscriptionPaths = new Set([
    '/osconsumerapi/v1/notice/subscribe',
    '/osconsumerapi/v1/notice/klaviyoSubscribe',
    '/osconsumerapi/four/smart/shop/user/feedback'
  ]);

  // 这里只列出注册和登录接口的固定路径。OAuth 登录路径的最后一段是动态参数，由 enrich 用正则表达式匹配。
  const accountPaths = new Set([
    '/userapi/v1/user/register',
    '/userapi/v1/user/loginByCode',
    '/userapi/v1/user/login/google',
    '/userapi/v1/user/third-login'
  ]);

  // Cookiebot 或 Shopify 任一方禁止统计，或检查时发生异常，都停止读取访客标识。
  function allowed() {
    try {
      if (w.Cookiebot && !w.Cookiebot.consent?.statistics) return false;
      const privacy = w.Shopify?.customerPrivacy;
      if (privacy?.analyticsProcessingAllowed && !privacy.analyticsProcessingAllowed()) return false;
      return true;
    } catch (error) {
      return false;
    }
  }

  // 同步读取访客标识。vid 优先取内存缓存，缺失时再从 Cookie 读取。
  function snapshot() {
    return allowed() ? readContext(w.__nmEnabled?.() === true) : {};
  }

  // 仅在当前同步流程已通过授权检查后读取，公开的 snapshot 始终自行检查授权。
  function readContext(nmEnabled) {
    const context = {};
    if (nmEnabled && vid) context.vid = vid;
    try {
      const cookies = d.cookie.split(';').map(value => value.trim());
      if (nmEnabled && !vid) {
        const cookieVid = cookies.find(value => value.startsWith('__nm_vid='))?.slice('__nm_vid='.length).trim();
        if (cookieVid) context.vid = cookieVid;
      }
      const cookie = cookies.find(value => value.startsWith('_ga='));
      const match = cookie && decodeURIComponent(cookie.slice(4)).match(/^GA\d+\.\d+\.(\d+\.\d+)$/);
      if (match) context.gaClientId = match[1];
    } catch (error) { /* Identifiers must never prevent a business action. */ }
    return context;
  }

  function publish(context) {
    const currentVid = context.vid || '';
    // 分别记录同步结果，避免一个统计接口异常时影响另一个或阻断业务请求。
    if (currentVid !== reportedVid) {
      try {
        w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({ visitor_vid: currentVid || null });
        reportedVid = currentVid;
      } catch (error) { /* 下次同步时重试。 */ }
    }
    if (currentVid !== gtagVid) {
      try {
        const gtag = typeof w.gtag === 'function' ? w.gtag : function () { w.dataLayer.push(arguments); };
        gtag('set', { vid: currentVid || undefined });
        gtagVid = currentVid;
      } catch (error) { /* 下次同步时重试。 */ }
    }
    return context;
  }

  // 只清理本模块尚未被 Klaviyo 消费的任务，保留共享队列中的其他操作。
  function clearQueuedIdentifies() {
    try {
      const queue = w._klOnsite;
      if (!Array.isArray(queue)) return;
      for (let i = queue.length - 1; i >= 0; i--) {
        if (queuedIdentifies.has(queue[i])) queue.splice(i, 1);
      }
    } catch (error) { /* 第三方队列不可修改时仍需完成本地授权状态更新。 */ }
  }

  function refresh(useCache = false) {
    const hasConsent = allowed();
    if (!hasConsent || w.__nmEnabled?.() !== true) {
      // 撤回授权或关闭归因后，旧查询不能再写回 vid，也不能被重新授权后的请求复用。
      pending = null;
      vid = '';
      if (!hasConsent) clearQueuedIdentifies();
      return Promise.resolve(publish(hasConsent ? readContext(false) : {}));
    }
    // 初始化和业务请求优先复用已有标识，外部显式调用 refresh() 仍可更新缓存。
    const context = useCache ? publish(readContext(true)) : null;
    if (context?.vid) return Promise.resolve(context);
    // 并发调用复用进行中的 SDK 查询，避免重复获取访客标识 vid。
    if (pending) return pending;
    if (typeof w.__nm?.getCartAttributes !== 'function') return Promise.resolve(context || publish(readContext(true)));
    let cutoff;
    // SDK 未及时返回时，超时后使用已有标识，避免业务请求一直等待。
    const query = Promise.race([
      Promise.resolve().then(() => pending === query && w.__nm.getCartAttributes({ timeout: SDK_TIMEOUT })),
      new Promise(resolve => { cutoff = w.setTimeout(resolve, REFRESH_TIMEOUT); })
    ]).then(result => {
      if (pending !== query) return snapshot();
      if (!allowed()) return {};
      if (w.__nmEnabled?.() !== true) return readContext(false);
      const value = result?.attributes?.__nm_vid;
      if (typeof value === 'string' && value.trim()) vid = value.trim();
      return publish(readContext(true));
    }).catch(() => publish(snapshot())).finally(() => {
      w.clearTimeout(cutoff);
      if (pending === query) pending = null;
    });
    pending = query;
    return pending;
  }

  // 由请求或跳转逻辑主动调用，仅向来源和路径均受信任的接口补充访客标识。
  async function enrich(url, params) {
    try {
      if (Object.prototype.toString.call(params) !== '[object Object]') return params;
      const target = new URL(url, w.location.origin);
      const accountPath = accountPaths.has(target.pathname) || /^\/account\/oauthAction\/(createLoginAccount|render)\/[^/]+$/.test(target.pathname);
      if (!subscriptionPaths.has(target.pathname) && !accountPath) return params;
      const apiOrigin = w.pageInfo?.api ? new URL(w.pageInfo.api, w.location.origin).origin : '';
      const trustedOrigin = trustedOrigins.has(target.origin) || target.origin === apiOrigin || (accountPath && target.origin === 'https://demo-gateway.hijackery.cn');
      if (!trustedOrigin) return params;
      const context = await refresh(true);
      if (!allowed()) return params;
      return { ...params, ...context };
    } catch (error) {
      return params;
    }
  }

  // 将访客标识与 Klaviyo 表单提供的邮箱或手机号关联，SDK 未就绪时先入队。
  async function identifyKlaviyoVisitor(metaData = {}) {
    try {
      const context = await refresh(true);
      if (!allowed()) return;
      const properties = {};
      if (context.vid) properties.vid = context.vid;
      if (context.gaClientId) properties.gaClientId = context.gaClientId;
      if (!Object.keys(properties).length) return;
      if (metaData.email) properties.email = metaData.email;
      if (metaData.phone_number) properties.phone_number = metaData.phone_number;
      if (typeof w.klaviyo?.identify === 'function') {
        await w.klaviyo.identify(properties);
      } else {
        w._klOnsite = w._klOnsite || [];
        const task = ['identify', properties];
        queuedIdentifies.add(task);
        w._klOnsite.push(task);
      }
    } catch (error) { /* Profile updates must not interrupt the form. */ }
  }

  w.addEventListener('klaviyoForms', event => {
    const detail = event.detail;
    if (!detail) return;
    if (detail.type === 'open' || detail.type === 'embedOpen' || detail.type === 'submit' || detail.type === 'stepSubmit') {
      identifyKlaviyoVisitor(detail.metaData);
    }
  });

  function openKlaviyoForm(formId) {
    w._klOnsite = w._klOnsite || [];
    w._klOnsite.push(['openForm', formId]);
  }

  function start() {
    w.clearTimeout(retryTimer);
    // 只停止上一轮重试，DOMContentLoaded 等重复初始化事件仍可复用进行中的查询。
    generation++;
    const currentGeneration = generation;
    // SDK 可能晚于页面初始化。未取得 vid 时限次重试。
    let attempts = 0;
    function retry() {
      refresh(true).then(context => {
        if (currentGeneration !== generation || context.vid) return;
        if (!allowed() || w.__nmEnabled?.() !== true) return;
        if (++attempts >= MAX_ATTEMPTS) return;
        retryTimer = w.setTimeout(retry, RETRY_INTERVAL);
      });
    }
    retry();
  }

  w.JackeryVisitor = { snapshot, refresh, enrich, openKlaviyoForm };
  w.addEventListener('CookiebotOnConsentReady', start);
  w.addEventListener('CookiebotOnAccept', start);
  w.addEventListener('CookiebotOnDecline', start);
  d.addEventListener('visitorConsentCollected', start);
  start();
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start, { once: true });
})(window, document);
