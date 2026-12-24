import { requestGet, requestPost } from '@jky/utilities';
import { USER_TOKEN_KEY, USER_ID_KEY } from '@jky/events';

/**
 * 三方登录回跳处理（jky-social-logined）
 */

/** @constant {string} 三方登录回跳标记的 query 参数名 */
const EmailExistParam = 'emailExist';

/** @constant {string} 三方登录回跳带的用户 id 参数名 */
const UidParam = 'uid';

/** @constant {string} 三方登录回跳带的渠道参数名 */
const SourceParam = 'source';

/** @constant {string} 三方登录回跳带的注册活动参数名 */
const RegisterActParam = 'register_act';

/**
 * @constant {Array<string>} 三方登录回跳会带的所有 query 参数名。
 * @description emailExist 决定回跳后的走向：'0'（邮箱未提供/未注册）弹绑定邮箱弹窗，
 * 非 0（如 '1'，邮箱已注册）直接调三方登录接口；uid / source / register_act 提交接口要用；
 * belongBrandChannel 前端用不到，但也不能留在地址栏里。五个全部会被删掉，
 * 删之前 uid / source / register_act 先存进 redirectParams，删了也还能用。
 */
const RedirectParamKeys = [
  EmailExistParam,
  UidParam,
  SourceParam,
  RegisterActParam,
  'belongBrandChannel'
];

/**
 * 本次三方登录回跳携带的 uid / source / register_act。
 * URL 会被清理，提交接口却还要用这几个值，所以读参数时先存到这里。
 * @type {{ uid: string, source: string, registerAct: string }}
 */
const redirectParams = { uid: '', source: '', registerAct: '' };

/** @constant {string} 发送邮箱验证码接口路径 */
const SendEmailCodePath = '/userapi/v1/sendAccountEmail';

/** @constant {string} 三方登录绑定邮箱接口路径 */
const ThirdLoginPath = '/userapi/v1/user/third-login';

/**
 * @constant {number} 发码接口的业务类型。
 * @description 与 jky-account 的 CodeTypes 为 3
 * 绑定邮箱既可能是新建账号也可能是已有账号，取这个共用的值。
 */
const BindCodeType = 3;

/** @constant {number} 验证码倒计时秒数 */
const CodeCountdownSeconds = 60;

/** @constant {number} 验证码错误的业务码：命中时回显到验证码字段，不弹全局提示 */
const VerifyCodeErrorCode = -533;

/**
 * @constant {Array<string>} 页面上仍保留、透传给绑定接口的业务参数名，提交时从 URL 上取。
 * @description register_act 不在这里——它属于三方登录回跳参数，
 * 已经在回跳那一刻存进 redirectParams 并从 URL 删掉了（见 RedirectParamKeys）。
 */
const ApiParamKeys = ['tag', 'return_url'];

const EmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @constant {string} 渠道标识的存储键。
 * @description 点击社交图标时由 jky-account.js 写入 sessionStorage，回跳后在这里读出来：
 * 文案里要带上渠道名（"X didn't share an email address with us."）。读不到时按设计稿默认 X。
 */
const ChannelStorageKey = 'jky-oauth-provider';

/**
 * @constant {Object<string, string>} 渠道展示名，绑定邮箱弹窗提示文案里用。
 * @description key 与 theme/snippets/jky-account-socials.liquid 的 data-oauth（也是后端路径末段）、
 * 回跳 URL 上的 source 对齐；新加渠道时三处要一致，否则这里会退回默认渠道名 X。
 */
const ChannelLabels = {
  google: 'Google',
  facebook: 'Facebook',
  x: 'X',
  apple: 'Apple',
  line: 'LINE',
  amazon: 'Amazon'
};

/** @constant {string} 读不到渠道时的默认值，与设计稿一致 */
const DefaultChannel = 'x';

/**
 * @constant {Object<string, string>} 渠道图标（14×14）。
 * @description 目前只有设计稿给的 X 标记；其余渠道不渲染图标——文案里已经带了渠道名，
 * 与其放一个对不上的图标，不如留空。缺图标时整个 <span> 也不会占位。
 */
const ChannelIcons = {
  x: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                            <path d="M13.7667 7C13.7667 10.7371 10.7371 13.7667 7 13.7667C3.26287 13.7667 0.233333 10.7371 0.233333 7C0.233333 3.26287 3.26287 0.233333 7 0.233333C10.7371 0.233333 13.7667 3.26287 13.7667 7Z" stroke-width="0.466667" stroke="#DDDDDD"/>
                            <path d="M3.84961 4.2002L6.20637 7.36826L3.99093 9.9752H4.95049L6.65529 7.97172L8.1387 9.96578H10.1496L7.67108 6.63406L9.76779 4.20959H8.8082L7.23552 6.04368L7.23378 6.04621L5.86052 4.2002H3.84961ZM4.98096 4.75115L5.55638 4.74173L9.03966 9.39206L8.46422 9.40146L4.98096 4.75115Z" fill-rule="evenodd" clip-rule="evenodd" fill="#222222"/>
                        </svg>`
};

/** @constant {string} 弹窗文案 JSON 的 script id，内容由 section settings 注入 */
const BindTextScriptId = 'jky-account-social-bind-text-json';

/** @constant {string} 渠道提示文案里的占位符 */
const ChannelPlaceholder = '{channel}';

/**
 * @constant {Object} 默认文案
 * @description 文案来自设计稿（设计稿里的两处笔误 yc → your、verity → verify 已修正）。
 * 运营侧可在 section 的「三方登录绑定邮箱文案」block 里逐条覆盖，没配的项退回这里，
 * 所以这里的值要和 schema 里的 default 保持一致。
 */
const DefaultBindText = {
  notice: `${ChannelPlaceholder} didn't share an email address with us.`,
  title: 'Add your email',
  desc: 'Enter your email and verify it to finish signing in.',
  email: 'Email address*',
  code: 'Code*',
  obtain: 'Obtain your verification code',
  // 两个勾选文案是 richtext，默认值带段落标签，与 schema 里的 default 保持一致
  terms: "<p>By signing up, you agree to Jackery's Terms of Use and Privacy Policy.</p>",
  subscribe: '<p>Send me news and special offers. I can unsubscribe at any time.</p>',
  submit: 'Continue',
  close: 'Close',
  requestError: 'Oops, something went wrong, Please try again later.',
  errors: {
    emailRequired: 'Please enter your email address.',
    emailInvalid: 'Please enter a valid email address.',
    codeRequired: 'Please enter the verification code.',
    agreementRequired: "Please agree to Jackery's Terms of Use and Privacy Policy."
  }
};

/**
 * 取一项文案：空值、非字符串都退回默认文案。
 * @param {Object|Array} config - 解析后的配置。
 * @param {string|number} key - 配置项。
 * @param {string} fallback - 默认文案。
 * @returns {string}
 */
function pickText(config, key, fallback) {
  const value = config?.[key];
  return typeof value === 'string' && value.trim() !== '' ? value : fallback;
}

/**
 * 拼装弹窗文案：section settings 优先，缺项用默认文案
 *
 * @returns {Object} 文案表。
 */
function resolveBindText() {
  let config = null;
  const script = document.getElementById(BindTextScriptId);
  if (script) {
    try {
      config = JSON.parse(script.textContent);
    } catch (error) {
      console.warn('[jky-social-logined] 绑定邮箱弹窗文案解析失败，使用默认文案', error);
    }
  }
  const noticeTemplate = pickText(config, 'notice', DefaultBindText.notice);
  const errors = config?.errors ?? null;

  return {
    notice: (channel) => noticeTemplate.replace(ChannelPlaceholder, channel),
    title: pickText(config, 'title', DefaultBindText.title),
    desc: pickText(config, 'desc', DefaultBindText.desc),
    email: pickText(config, 'email', DefaultBindText.email),
    code: pickText(config, 'code', DefaultBindText.code),
    obtain: pickText(config, 'obtain', DefaultBindText.obtain),
    terms: pickText(config, 'terms', DefaultBindText.terms),
    subscribe: pickText(config, 'subscribe', DefaultBindText.subscribe),
    submit: pickText(config, 'submit', DefaultBindText.submit),
    close: pickText(config, 'close', DefaultBindText.close),
    requestError: pickText(config, 'requestError', DefaultBindText.requestError),
    errors: {
      emailRequired: pickText(errors, 'emailRequired', DefaultBindText.errors.emailRequired),
      emailInvalid: pickText(errors, 'emailInvalid', DefaultBindText.errors.emailInvalid),
      codeRequired: pickText(errors, 'codeRequired', DefaultBindText.errors.codeRequired),
      agreementRequired: pickText(errors, 'agreementRequired', DefaultBindText.errors.agreementRequired)
    }
  };
}

const HtmlEscapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * 转义插入 HTML。
 * @param {unknown} value - 待转义的值。
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HtmlEscapes[char]);
}

/**
 * 取本次三方登录的渠道标识
 * @returns {string} 渠道 key。
 */
function takeChannel() {
  if (redirectParams.source in ChannelLabels) return redirectParams.source;
  let channel = '';
  try {
    channel = window.sessionStorage?.getItem(ChannelStorageKey) ?? '';
    window.sessionStorage?.removeItem(ChannelStorageKey);
  } catch (_) {}
  return channel in ChannelLabels ? channel : DefaultChannel;
}

/**
 * 从当前 URL 上取透传给绑定接口的业务参数。
 * @returns {Object<string, string>} 参数集合。
 */
function resolveApiParams() {
  const params = {};
  const search = new URL(window.location.href).searchParams;
  for (const key of ApiParamKeys) {
    const value = search.get(key);
    if (value) params[key] = value;
  }
  if (!params.return_url) params.return_url = window.location.origin + window.location.pathname;
  return params;
}

/**
 * 统一的请求异常提示：走全局 toast（window.pushErrorMessage）。
 * @param {string} message - 提示文案。
 */
function pushError(message) {
  if (typeof window.pushErrorMessage === 'function') {
    window.pushErrorMessage(message);
    return;
  }
  console.warn('[jky-social-logined]', message);
}

/**
 * 登录成功后保存凭证：jackery_token → USER_TOKEN_KEY，id_token → USER_ID_KEY。
 * @param {{ jackery_token?: string, id_token?: string }} [data] - 接口返回的 data。
 */
function saveAuth(data) {
  const utils = window.Jackery?.Utils;
  if (typeof utils?.cookie?.set !== 'function') {
    console.warn('[jky-social-logined] Jackery.Utils.cookie 未就绪，登录凭证未保存');
    return;
  }
  if (data?.jackery_token) utils.cookie.set(USER_TOKEN_KEY, data.jackery_token);
  if (data?.id_token) utils.cookie.set(USER_ID_KEY, data.id_token);
}

/**
 * 切换按钮的 loading 态：禁用点击并前置一个转圈动画。
 * @param {HTMLElement|null} button
 * @param {boolean} loading
 */
function setLoading(button, loading) {
  if (!button) return;
  button.disabled = loading;
  const spinner = button.querySelector('.jky-account__spinner');
  if (loading) {
    if (spinner) return;
    const icon = document.createElement('span');
    icon.className = 'jky-account__spinner w-4 h-4 mr-2 rounded-full';
    icon.setAttribute('aria-hidden', 'true');
    button.prepend(icon);
    return;
  }
  spinner?.remove();
}

/**
 * 绑定邮箱弹窗的 HTML
 * @param {string} channel - 渠道 key。
 * @param {Object} text - 文案表，见 resolveBindText。
 * @returns {string}
 */
function renderBindModal(channel, text) {
  const label = ChannelLabels[channel] ?? ChannelLabels[DefaultChannel];
  const icon = ChannelIcons[channel] ?? '';

  return `
        <div class="jky-account jky-social-bind relative w-full bg-white">
            <div class="jky-social-bind__head relative w-full lg:h-14 h-10">
                <button
                    type="button"
                    class="jky-social-bind__close absolute top-3 right-3 flex lg:w-8 w-6 lg:h-8 h-6 p-0 border-0 bg-transparent"
                    data-bind-close
                    aria-label="${escapeHtml(text.close)}"
                >
                    <svg class="w-8 h-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                        <path d="M9.33301 9.3335L22.6663 22.6668" stroke-width="2" stroke-linecap="square" stroke-linejoin="round" stroke="currentColor"/>
                        <path d="M9.33301 22.6668L22.6663 9.3335" stroke-width="2" stroke-linecap="square" stroke-linejoin="round" stroke="currentColor"/>
                    </svg>
                </button>
            </div>

            <div class="px-4 lg:px-8 pb-6 lg:pb-8">
                <div class="flex justify-center">
                    <span class="jky-social-bind__notice inline-flex items-center gap-1 px-2 py-1 rounded-full border border-solid">
                        ${icon}
                        <span class="jky-social-bind__notice-text text-sm font-medium">${escapeHtml(text.notice(label))}</span>
                    </span>
                </div>

                <h2 class="jky-account__title jky-social-bind__title mt-3 text-xl text-center font-semibold">${escapeHtml(text.title)}</h2>
                <p class="jky-social-bind__desc mt-3 text-center text-sm lg:text-base">${escapeHtml(text.desc)}</p>

                <div class="jky-social-bind__fields mt-2.5 lg:mt-5 flex flex-col gap-2.5 lg:gap-4">
                    <div class="jky-account__field">
                        <input
                            class="jky-account__input block w-full lg:h-12 h-11 lg:py-3.5 py-3 lg:px-4 px-3 text-sm bg-white border-0 rounded-none placeholder:text-black/30"
                            type="email"
                            name="email"
                            autocomplete="off"
                            placeholder="${escapeHtml(text.email)}"
                        />
                        <p class="jky-account__error mt-1 text-sm" hidden></p>
                    </div>

                    <div class="jky-account__field">
                        <div class="jky-account__code-field relative">
                            <input
                                class="jky-account__input block w-full lg:h-12 h-11 lg:py-3.5 py-3 lg:pl-4 pl-3 pr-44 text-sm bg-white border-0 rounded-none placeholder:text-black/30"
                                type="text"
                                name="code"
                                autocomplete="off"
                                placeholder="${escapeHtml(text.code)}"
                            />
                            <button
                                type="button"
                                class="jky-account__obtain-code absolute right-4 top-1/2 -translate-y-1/2 p-0 border-0 bg-transparent text-sm"
                                data-bind-obtain
                                aria-disabled="true"
                            >${escapeHtml(text.obtain)}</button>
                        </div>
                        <p class="jky-account__error mt-1 text-sm" hidden></p>
                    </div>
                </div>

                <div class="jky-social-bind__agreements mt-4 flex flex-col gap-2.5">
                    <div class="jky-account__field">
                        <label class="jky-account__agreement flex items-start gap-x-2.5">
                            <input
                                class="jky-account__agreement-checkbox cursor-pointer shrink-0 w-4 h-4 mt-0.5 appearance-none bg-white bg-center bg-no-repeat"
                                type="checkbox"
                                name="agreement"
                            />
                            <div class="jky-account__agreement-text text-sm text-black/65">${text.terms}</div>
                        </label>
                        <p class="jky-account__error mt-1 text-sm" hidden></p>
                    </div>

                    <div class="jky-account__field">
                        <label class="jky-account__agreement flex items-start gap-x-2.5">
                            <input
                                class="jky-account__agreement-checkbox cursor-pointer shrink-0 w-4 h-4 mt-0.5 appearance-none bg-white bg-center bg-no-repeat"
                                type="checkbox"
                                name="subscribe"
                            />
                            <div class="jky-account__agreement-text text-sm text-black/65">${text.subscribe}</div>
                        </label>
                    </div>
                </div>

                <button
                    type="button"
                    class="jky-account__submit flex items-center justify-center w-full lg:h-14 h-10 mt-4 p-0 border-0 text-xl font-semibold text-white line-clamp-1"
                    data-bind-submit
                >${escapeHtml(text.submit)}</button>
            </div>
        </div>
    `;
}

/**
 * 标记或清除字段的错误态。
 * @param {HTMLInputElement} input
 * @param {string} message - 错误文案，空字符串表示清除。
 */
function setFieldError(input, message) {
  if (message) {
    input.setAttribute('aria-invalid', 'true');
  } else {
    input.removeAttribute('aria-invalid');
  }
  const error = input.closest('.jky-account__field')?.querySelector('.jky-account__error');
  if (!error) return;
  error.textContent = message;
  if (message) {
    error.removeAttribute('hidden');
  } else {
    error.setAttribute('hidden', '');
  }
}

/**
 * 给弹窗内容绑事件，并接管「获取验证码」倒计时与提交。
 *
 * 返回的 cleanup 用于在关闭弹窗时清掉定时器——倒计时是基于 setInterval 的，
 * 弹窗关了定时器还在跑的话，回调里拿到的按钮已经脱离文档，白白跑满 60 秒。
 *
 * @param {HTMLElement} root - 弹窗内容根节点。
 * @param {Function} close - 关闭弹窗。
 * @param {Object} text - 文案表，见 resolveBindText。
 * @returns {Function} cleanup。
 */
function bindBindModal(root, close, text) {
  const emailInput = root.querySelector('input[name="email"]');
  const codeInput = root.querySelector('input[name="code"]');
  const agreementInput = root.querySelector('input[name="agreement"]');
  const subscribeInput = root.querySelector('input[name="subscribe"]');
  const obtainButton = root.querySelector('[data-bind-obtain]');
  const submitButton = root.querySelector('[data-bind-submit]');

  /** @type {number|null} 倒计时定时器 */
  let timer = null;
  /** @type {string} 倒计时结束后要还原的按钮文案 */
  let obtainLabel = obtainButton?.textContent ?? '';
  /** @type {boolean} 提交请求是否进行中，避免重复提交 */
  let submitting = false;

  root.querySelector('[data-bind-close]')?.addEventListener('click', close);
  // 本流程没有「上一步」，返回按钮与关闭等价；后续若加前置步骤，改这里即可
  root.querySelector('[data-bind-back]')?.addEventListener('click', close);

  /**
   * 按邮箱格式同步「获取验证码」的可用状态；倒计时中不动，保持可用色。
   */
  const syncObtainState = () => {
    if (!obtainButton || timer) return;
    const disabled = !EmailPattern.test(emailInput?.value.trim() ?? '');
    obtainButton.setAttribute('aria-disabled', String(disabled));
  };

  const clearCountdown = () => {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    if (obtainButton) obtainButton.textContent = obtainLabel;
    syncObtainState();
  };

  const startCountdown = () => {
    clearCountdown();
    if (!obtainButton) return;
    obtainLabel = obtainButton.textContent;
    obtainButton.removeAttribute('aria-disabled');
    let remaining = CodeCountdownSeconds;
    obtainButton.textContent = `${remaining}s`;

    timer = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        obtainButton.textContent = `${remaining}s`;
        return;
      }
      clearCountdown();
    }, 1000);
  };

  /**
   * 发送验证码：邮箱不合法先标红不发请求；成功才启动倒计时，
   * 避免接口没发出去却进入 60 秒冷却。
   */
  const sendCode = async () => {
    const email = emailInput?.value.trim() ?? '';
    if (!email) {
      setFieldError(emailInput, text.errors.emailRequired);
      return;
    }
    if (!EmailPattern.test(email)) {
      setFieldError(emailInput, text.errors.emailInvalid);
      return;
    }
    if (timer) return;

    setLoading(obtainButton, true);
    try {
      const result = await requestGet(SendEmailCodePath, { email, type: BindCodeType });
      if (result?.code !== 200) {
        console.warn('[jky-social-logined] 验证码发送失败', result);
        pushError(result?.message || text.requestError);
        return;
      }
      startCountdown();
    } catch (error) {
      console.error('[jky-social-logined] 验证码发送请求失败', error);
      pushError(text.requestError);
    } finally {
      setLoading(obtainButton, false);
    }
  };

  /**
   * 校验全部字段，未通过时逐项标红，并把焦点移到第一个出错的字段。
   * @returns {boolean} 是否全部通过。
   */
  const validate = () => {
    const email = emailInput?.value.trim() ?? '';
    const message = !email
      ? text.errors.emailRequired
      : !EmailPattern.test(email)
        ? text.errors.emailInvalid
        : '';
    setFieldError(emailInput, message);

    const codeMessage = codeInput?.value.trim() ? '' : text.errors.codeRequired;
    setFieldError(codeInput, codeMessage);

    const agreementMessage = agreementInput?.checked ? '' : text.errors.agreementRequired;
    setFieldError(agreementInput, agreementMessage);

    const firstInvalid = [emailInput, codeInput, agreementInput].find(
      (input) => input?.hasAttribute('aria-invalid')
    );
    firstInvalid?.focus();

    return !message && !codeMessage && !agreementMessage;
  };

  /**
   * 提交绑定：POST /userapi/v1/user/third-login，邮箱 + 验证码 + 回跳带的 uid / source，
   * 成功后保存凭证并跳转。
   *
   * 成功后不解锁，与 jky-account 的登录/注册一致——接口响应完到页面真正跳走之间会停留
   * 一会儿，提前解锁会让人以为没点上而重复提交；只有失败才恢复按钮。
   * 接口没给跳转地址时页面不会跳走，这时必须解锁，否则按钮永久转圈。
   */
  const submit = async () => {
    if (submitting || !validate()) return;
    submitting = true;
    setLoading(submitButton, true);

    try {
      const result = await requestPost(ThirdLoginPath, {
        email: emailInput.value.trim(),
        verificationCode: codeInput.value.trim(),
        shopifyShopId: window?.pageInfo?.shopId,
        subscribe: subscribeInput?.checked ? 1 : 0,
        // 回跳带来的三方用户、渠道与注册活动，consumeRedirectParams 在删 URL 前存进了 redirectParams
        ...(redirectParams.uid ? { uid: redirectParams.uid } : {}),
        ...(redirectParams.source ? { source: redirectParams.source } : {}),
        ...(redirectParams.registerAct ? { [RegisterActParam]: redirectParams.registerAct } : {}),
        ...resolveApiParams()
      });

      if (result?.code !== 200) {
        // 验证码错：标在验证码框上，出错的是这个框、要改的也是这个框
        if (result?.code === VerifyCodeErrorCode) {
          setFieldError(codeInput, result?.message || text.requestError);
        } else {
          pushError(result?.message || text.requestError);
        }
        submitting = false;
        setLoading(submitButton, false);
        return;
      }

      saveAuth(result?.data);
      const redirectUrl = result?.data?.redirect_url;
      if (!redirectUrl) {
        submitting = false;
        setLoading(submitButton, false);
        window.location.reload();
        return;
      }
      window.location.href = redirectUrl;
    } catch (error) {
      pushError(text.requestError);
      submitting = false;
      setLoading(submitButton, false);
    }
  };

  emailInput?.addEventListener('input', () => {
    if (emailInput.hasAttribute('aria-invalid')) setFieldError(emailInput, '');
    syncObtainState();
  });
  codeInput?.addEventListener('input', () => {
    if (codeInput.hasAttribute('aria-invalid')) setFieldError(codeInput, '');
  });
  agreementInput?.addEventListener('change', () => {
    if (agreementInput.hasAttribute('aria-invalid')) setFieldError(agreementInput, '');
  });
  obtainButton?.addEventListener('click', sendCode);
  submitButton?.addEventListener('click', submit);

  return clearCountdown;
}

/**
 * 等 ZModle 挂到全局
 * @returns {Promise<boolean>} ZModle 是否可用。
 */
async function waitForZModle() {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    if (typeof window.ZModle?.getInstance === 'function') return true;
    if (attempt === 5) break;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return false;
}

/**
 * 弹出绑定邮箱弹窗（ZModle）
 *
 * @returns {Promise<Object|null>} ZModle 实例；未弹窗时返回 null。
 */
async function openBindModal() {
  if (!(await waitForZModle())) {
    console.warn('[jky-social-logined] ZModle 未加载，绑定邮箱弹窗已跳过');
    return null;
  }
  let modal = null;
  let cleanup = null;
  const close = () => {
    cleanup?.();
    modal?.closeModal();
  };
  const text = resolveBindText();

  modal = window.ZModle.getInstance(renderBindModal(takeChannel(), text), {
    id: 'jky-account__EmailExist',
    class: 'jky-account__EmailExist',
    clickOutsideToClose: false,
    cb: (el) => {
      cleanup = bindBindModal(el, close, text);
    }
  });

  return modal;
}

/**
 * 把三方登录回跳带的所有 query 参数从 URL 上删掉。
 * @returns {void}
 */
function removeRedirectParams() {
  const url = new URL(window.location.href);
  let changed = false;
  for (const key of RedirectParamKeys) {
    if (!url.searchParams.has(key)) continue;
    url.searchParams.delete(key);
    changed = true;
  }
  // replaceState 不进历史记录，后退不会回到带参数的地址再触发一遍
  if (changed) window.history.replaceState(window.history.state, '', url.toString());
}

/**
 * 邮箱已注册的三方用户直接登录：POST {window.pageInfo.api}/userapi/v1/user/third-login。
 *
 * 回跳的 emailExist 非 0（如 '1'）说明该三方账号已有对应站内账号，不需要补邮箱验证，
 * 直接用回跳带的 uid / source 完成登录。成功后保存凭证并按 redirect_url 跳转，
 * 没给跳转地址就刷新当前页；失败不跳转，走全局 toast 提示。
 *
 * @returns {Promise<void>}
 */
async function loginWithRedirectParams() {
  try {
    const result = await requestPost(ThirdLoginPath, {
      shopifyShopId: window?.pageInfo?.shopId,
      // 回跳带来的三方用户、渠道与注册活动，consumeRedirectParams 在删 URL 前存进了 redirectParams
      ...(redirectParams.uid ? { uid: redirectParams.uid } : {}),
      ...(redirectParams.source ? { source: redirectParams.source } : {}),
      ...(redirectParams.registerAct ? { [RegisterActParam]: redirectParams.registerAct } : {}),
      ...resolveApiParams()
    });

    if (result?.code !== 200) {
      console.warn('[jky-social-logined] 三方直接登录失败', result);
      pushError(result?.message || DefaultBindText.requestError);
      return;
    }

    saveAuth(result?.data);
    const redirectUrl = result?.data?.redirect_url;
    if (!redirectUrl) {
      window.location.reload();
      return;
    }
    window.location.href = redirectUrl;
  } catch (error) {
    console.error('[jky-social-logined] 三方直接登录请求失败', error);
    pushError(DefaultBindText.requestError);
  }
}

/**
 * 读取并消费三方登录回跳参数
 * @returns {void}
 */
function consumeRedirectParams() {
  const search = new URL(window.location.href).searchParams;
  if (!RedirectParamKeys.some((key) => search.has(key))) return;
  redirectParams.uid = search.get(UidParam) ?? '';
  redirectParams.source = search.get(SourceParam) ?? '';
  redirectParams.registerAct = search.get(RegisterActParam) ?? '';
  const value = search.get(EmailExistParam);
  try {
    // 不 await：ZModle 可能要等几秒，等它会拖住 URL 清理，
    // 参数会在地址栏里多挂几秒，刷新或把链接分享出去都会再弹一次
    if (value === '0') {
      openBindModal().catch((error) => {
        console.warn('[jky-social-logined] 绑定邮箱弹窗渲染失败', error);
      });
    } else if (value) {
      // 非 0：邮箱已注册，直接走三方登录，不弹绑定弹窗
      loginWithRedirectParams();
    }
  } finally {
    removeRedirectParams();
  }
}

function init() {
  consumeRedirectParams();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
