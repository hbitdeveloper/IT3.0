/**
 * @file jky-cart-intercept.js
 * @description 购物车请求拦截器：重写 window.fetch，对 /cart/add、/cart/change、/cart/update 等
 * 购物车请求进行拦截，交由注册的 callback 处理请求参数（params / url / method / headers），
 * 处理完成后使用处理后的参数继续执行原请求。
 *
 * 模块为原生 ESM，被 import 时会自动安装拦截（幂等），也可手动调用 installCartFetchInterceptor()。
 *
 * @example
 * // 1. 拦截所有购物车请求，统一追加 sections 参数
 * import { onCartRequest } from '@jky/cart-intercept';
 *
 * const off = onCartRequest((ctx) => {
 *   ctx.params = { ...ctx.params, sections: 'jky-cart' };
 *   return ctx; // 返回上下文，请求会用新参数继续执行
 * });
 *
 * // 取消注册
 * off();
 *
 * @example
 * // 2. 只拦截 cart/add，且通过异步 callback 处理后再放行
 * onCartRequest('add', async (ctx) => {
 *   const extra = await fetchGiftOptions();
 *   ctx.params.items = [...(ctx.params.items ?? []), ...extra];
 *   return ctx;
 * });
 *
 * @example
 * // 3. 中断请求
 * onCartRequest('update', (ctx) => {
 *   if (!ctx.params.quantity) return false; // 返回 false 取消本次请求（以 AbortError reject）
 *   return ctx;
 * });
 */

/**
 * 默认被拦截的购物车动作（对应 /cart/<action>.js）
 * @type {Set<string>}
 */
export const CART_ACTIONS = new Set(['add', 'change', 'update', 'clear']);

/**
 * 拦截上下文
 * @typedef {Object} CartRequestContext
 * @property {string} action - 购物车动作：add | change | update | clear ...
 * @property {string} url - 请求地址
 * @property {string} method - 请求方法
 * @property {Headers} headers - 请求头，可直接 set/append
 * @property {Object|FormData|URLSearchParams|string|Blob|null} params - 请求参数；
 *   JSON 请求会被解析为对象，urlencoded 会被解析为对象，FormData / URLSearchParams 原样透传
 * @property {RequestInit} options - 完整的 fetch 配置，可整体覆盖
 * @property {boolean} [cancel] - callback 返回时置为 true 可取消本次请求
 */

/**
 * 拦截回调
 * @typedef {(context: CartRequestContext) =>
 *   (CartRequestContext|false|null|void|Promise<CartRequestContext|false|null|void>)} CartInterceptorCallback
 * 返回 false / null / { cancel: true } 表示取消请求；
 * 返回 undefined（或不返回）表示沿用被 callback 就地修改后的上下文；
 * 返回上下文对象表示用返回值覆盖。
 */

/** @type {Set<{callback: CartInterceptorCallback, actions: string[]|null}>} */
const interceptors = new Set();

/** @type {typeof fetch|null} 未重写前的原生 fetch */
let nativeFetch = null;

/** @type {boolean} 是否已安装 */
let installed = false;

/** @type {RegExp} 根据 CART_ACTIONS 动态生成，支持 /cart/add.js、/ja/cart/change 等 */
let cartPathRegExp = buildCartPathRegExp();

function buildCartPathRegExp() {
  return new RegExp(`(?:^|/)cart/(${[...CART_ACTIONS].join('|')})(?:\\.js)?(?=[/?#]|$)`, 'i');
}

/**
 * 注册一个需要拦截的购物车动作
 * @param {string} action - 例如 'add'
 */
export function addCartAction(action) {
  if (!action) return;
  CART_ACTIONS.add(String(action).toLowerCase());
  cartPathRegExp = buildCartPathRegExp();
}

/**
 * 移除一个已注册的购物车动作
 * @param {string} action
 */
export function removeCartAction(action) {
  CART_ACTIONS.delete(String(action).toLowerCase());
  cartPathRegExp = buildCartPathRegExp();
}

/**
 * 判断某个地址是否为购物车请求，并返回对应动作（非购物车请求返回 null）
 * 仅匹配同源地址，避免误伤第三方接口
 * @param {string|URL|Request} url
 * @returns {string|null}
 */
export function getCartAction(url) {
  const pathname = resolvePathname(getRequestUrl(url));
  if (!pathname) return null;
  const matched = cartPathRegExp.exec(pathname);
  return matched ? matched[1].toLowerCase() : null;
}

/**
 * 注册购物车请求拦截器
 * @param {string|string[]|CartInterceptorCallback} actionsOrCallback - 动作（可省略）或回调
 * @param {CartInterceptorCallback} [callback] - 拦截回调
 * @returns {() => boolean} 取消注册函数
 *
 * @example
 * onCartRequest(ctx => ctx);                     // 拦截所有
 * onCartRequest('add', ctx => ctx);              // 仅 add
 * onCartRequest(['add', 'update'], ctx => ctx);  // add 与 update
 */
export function onCartRequest(actionsOrCallback, callback) {
  const isCallbackFirst = typeof actionsOrCallback === 'function';
  const handler = isCallbackFirst ? actionsOrCallback : callback;
  if (typeof handler !== 'function') return () => false;

  const actions = isCallbackFirst || actionsOrCallback == null
    ? null
    : [].concat(actionsOrCallback).map((action) => String(action).toLowerCase());

  const interceptor = { callback: handler, actions };
  interceptors.add(interceptor);
  return () => interceptors.delete(interceptor);
}

/**
 * 移除已注册的拦截器
 * @param {CartInterceptorCallback} callback
 * @returns {boolean}
 */
export function offCartRequest(callback) {
  for (const interceptor of interceptors) {
    if (interceptor.callback === callback) return interceptors.delete(interceptor);
  }
  return false;
}

/**
 * 是否已安装拦截
 * @returns {boolean}
 */
export function isCartFetchInstalled() {
  return installed;
}

/**
 * 安装 fetch 拦截（幂等）。模块被 import 时会自动调用一次。
 * @returns {boolean} 是否安装成功
 */
export function installCartFetchInterceptor() {
  if (installed) return true;
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return false;

  nativeFetch = window.fetch.bind(window);
  try {
    window.fetch = cartFetch;
    installed = true;
  } catch (error) {
    console.error('[jky-cart-intercept] 重写 fetch 失败：', error);
    return false;
  }
  return true;
}

/**
 * 卸载拦截，还原原生 fetch（已注册的 callback 仍会保留）
 * @returns {boolean}
 */
export function uninstallCartFetchInterceptor() {
  if (!installed || !nativeFetch) return false;
  window.fetch = nativeFetch;
  installed = false;
  return true;
}

/**
 * 获取未被重写的原生 fetch
 * @returns {typeof fetch|null}
 */
export function getNativeFetch() {
  return nativeFetch;
}

/**
 * 重写后的 fetch：命中购物车请求且存在拦截器时，先交给 callback 处理参数，再继续请求
 * @param {RequestInfo|URL} input
 * @param {RequestInit} [init]
 * @returns {Promise<Response>}
 */
async function cartFetch(input, init) {
  const action = getCartAction(input);
  const matched = action
    ? [...interceptors].filter((item) => !item.actions || item.actions.includes(action))
    : [];

  if (!action || matched.length === 0) return nativeFetch(input, init);

  const options = buildOptions(input, init);
  const headers = new Headers(options.headers ?? {});
  const contentType = headers.get('Content-Type') || '';
  const rawBody = await resolveBody(input, init);
  const params = parseBody(rawBody, contentType);

  /** @type {CartRequestContext} */
  let context = {
    action,
    url: getRequestUrl(input),
    method: String(options.method || (isRequest(input) ? input.method : 'POST')).toUpperCase(),
    headers,
    params,
    options
  };

  const snapshot = takeSnapshot(context);

  for (const interceptor of matched) {
    let result;
    try {
      result = await interceptor.callback(context);
    } catch (error) {
      console.error(`[jky-cart-intercept] cart/${action} 拦截器执行异常：`, error);
      continue;
    }

    // 取消请求：返回 false / null / { cancel: true }
    if (result === false || result === null || (result && result.cancel)) {
      return Promise.reject(
        new DOMException(`[jky-cart-intercept] cart/${action} 请求已被拦截器取消`, 'AbortError')
      );
    }

    if (result && typeof result === 'object') context = { ...context, ...result };
  }

  // callback 未做任何修改时，透传原始参数，避免重建 Request 带来的副作用
  if (takeSnapshot(context) === snapshot) return nativeFetch(input, init);

  const finalHeaders = new Headers(context.headers ?? {});
  const nextOptions = { ...options, ...(context.options ?? {}) };
  nextOptions.method = context.method || nextOptions.method;
  nextOptions.headers = finalHeaders;

  const body = serializeBody(context.params, finalHeaders.get('Content-Type') || contentType);
  if (body === undefined) delete nextOptions.body;
  else nextOptions.body = body;

  return nativeFetch(context.url || getRequestUrl(input), nextOptions);
}

function isRequest(input) {
  return typeof Request !== 'undefined' && input instanceof Request;
}

function getRequestUrl(input) {
  if (typeof input === 'string') return input;
  if (typeof URL !== 'undefined' && input instanceof URL) return input.href;
  if (isRequest(input)) return input.url;
  try {
    return String(input);
  } catch {
    return '';
  }
}

function resolvePathname(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url, typeof window !== 'undefined' ? window.location.href : undefined);
    // 跨域地址不拦截
    if (typeof window !== 'undefined' && window.location && parsed.origin !== window.location.origin) return '';
    return parsed.pathname;
  } catch {
    return String(url).split(/[?#]/)[0];
  }
}

function buildOptions(input, init) {
  const base = isRequest(input)
    ? {
        method: input.method,
        headers: new Headers(input.headers),
        credentials: input.credentials,
        mode: input.mode,
        cache: input.cache,
        redirect: input.redirect,
        referrer: input.referrer,
        integrity: input.integrity,
        keepalive: input.keepalive,
        signal: input.signal
      }
    : {};
  return { ...base, ...(init ?? {}) };
}

async function resolveBody(input, init) {
  if (init && init.body !== undefined && init.body !== null) return init.body;
  if (isRequest(input) && input.method !== 'GET' && input.method !== 'HEAD') {
    try {
      // clone 后读取，避免消耗原始 Request 的 body
      return await input.clone().text();
    } catch (error) {
      return undefined;
    }
  }
  return undefined;
}

function isJsonContentType(contentType) {
  return /application\/json/i.test(contentType);
}

function isUrlEncodedContentType(contentType) {
  return /application\/x-www-form-urlencoded/i.test(contentType);
}

/**
 * 将请求体解析为便于 callback 处理的结构
 * @returns {Object|FormData|URLSearchParams|string|Blob|null}
 */
function parseBody(body, contentType) {
  if (body === undefined || body === null) return null;
  if (typeof body !== 'string') return body; // FormData / URLSearchParams / Blob / 普通对象 原样透传
  if (isJsonContentType(contentType)) {
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }
  if (isUrlEncodedContentType(contentType)) return Object.fromEntries(new URLSearchParams(body));
  return body;
}

/**
 * 将 callback 处理后的参数还原为请求体
 * @returns {BodyInit|undefined}
 */
function serializeBody(params, contentType) {
  if (params === undefined || params === null) return undefined;
  if (typeof params === 'string') return params;
  if (typeof FormData !== 'undefined' && params instanceof FormData) return params;
  if (typeof URLSearchParams !== 'undefined' && params instanceof URLSearchParams) return params;
  if (typeof Blob !== 'undefined' && params instanceof Blob) return params;
  if (typeof ArrayBuffer !== 'undefined' && (params instanceof ArrayBuffer || ArrayBuffer.isView(params))) return params;
  if (typeof ReadableStream !== 'undefined' && params instanceof ReadableStream) return params;
  if (isUrlEncodedContentType(contentType)) return new URLSearchParams(params).toString();
  return JSON.stringify(params);
}

/**
 * 生成上下文快照，用于判断 callback 是否真的改动了请求
 * @param {CartRequestContext} context
 * @returns {string}
 */
function takeSnapshot(context) {
  return [
    context.url,
    context.method,
    stringifyHeaders(context.headers),
    snapshotParams(context.params),
    context.options === undefined ? '' : snapshotParams(context.options.body)
  ].join('|');
}

function stringifyHeaders(headers) {
  try {
    return JSON.stringify([...(new Headers(headers ?? {})).entries()].sort());
  } catch {
    return String(headers);
  }
}

function snapshotParams(params) {
  if (params === undefined || params === null) return '';
  if (typeof params === 'string') return params;
  if (typeof FormData !== 'undefined' && params instanceof FormData) return JSON.stringify([...params.entries()]);
  if (typeof URLSearchParams !== 'undefined' && params instanceof URLSearchParams) return params.toString();
  try {
    return JSON.stringify(params);
  } catch {
    return String(params);
  }
}

installCartFetchInterceptor();
