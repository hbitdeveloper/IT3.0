import { Component } from '@jky/component';
import { requestGet, requestPost } from '@jky/utilities';
import { USER_TOKEN_KEY, USER_ID_KEY } from '@jky/events';
import { getPublicKeyAndEncode, PublicKeyMethods } from '@jky/getPublicKeyAndEncode';
/**
 * @namespace AccountContents
 * @description modal 中可切换的内容类型。
 */
const AccountContents = {
  login: 'login',
  register: 'register',
  password: 'password',
  verify: 'verify',
  reset: 'reset'
};

const AccountViewModules = {
  [AccountContents.login]: 'Login_Modal_V2',
  [AccountContents.register]: 'Signup_Modal_V2'
};

/**
 * @constant {Object<string, Array<string>>} 各 content 用到的密码可见性作用域（PasswordScopes 的 key）。
 * @description 切换 content 清空旧面板时，连这些输入框的「显示密码」状态一起复位，
 * 否则下次回来框是空的却仍是明文输入。没列在这里的 content 没有密码框。
 */
const ContentPasswordScopes = {
  [AccountContents.password]: ['login'],
  [AccountContents.reset]: ['current', 'new']
};

/**
 * @namespace PasswordScopes
 * @description 可切换明文的密码输入框，key 为声明式事件传入的 scope。
 */
const PasswordScopes = {
  login: { input: 'loginPasswordInput', toggle: 'loginPasswordToggle' },
  current: { input: 'resetPasswordCurrentInput', toggle: 'resetPasswordCurrentToggle' },
  new: { input: 'resetPasswordNewInput', toggle: 'resetPasswordNewToggle' }
};

/**
 * @namespace CodeTypes
 * @description 发送邮箱验证码接口的业务类型。
 */
const CodeTypes = {
  welcome: 1, // 欢迎加入
  register: 8, // 注册验证
  security: 3, // 安全验证（忘记密码）
  account: 4, // 账户验证
  passwordless: 8 // 免密登录
};

/**
 * @namespace CodeScopes
 * @description 可发送验证码的内容，key 为声明式事件传入的 scope。
 * email / button 为对应的输入框与按钮 ref；type 为发码接口的业务类型。
 */
const CodeScopes = {
  login: { email: 'loginEmailInput', button: 'loginObtainCode', type: CodeTypes.passwordless },
  verify: { email: 'verifyEmailInput', button: 'verifyObtainCode', type: CodeTypes.security },
  register: { email: 'registerEmailInput', button: 'registerObtainCode', type: CodeTypes.register }
};

/**
 * @namespace EmailInputRefs
 * @description 各 content 邮箱输入框的 ref，用于跨 content 回填邮箱。
 * 密码登录 content 不发验证码，不在 CodeScopes 里，单独在这里登记。
 */
const EmailInputRefs = {
  [AccountContents.login]: CodeScopes.login.email,
  [AccountContents.password]: 'passwordEmailInput',
  [AccountContents.register]: CodeScopes.register.email
};

/** @constant {number} 验证码倒计时秒数 */
const CodeCountdownSeconds = 60;

/** @constant {string} 邮箱查新接口路径 */
const CheckExistPath = '/userapi/v1/user/exist';

/** @constant {string} 发送邮箱验证码接口路径 */
const SendEmailCodePath = '/userapi/v1/sendAccountEmail';

/** @constant {string} 验证码登录接口路径 */
const LoginByCodePath = '/userapi/v1/user/loginByCode';

/** @constant {string} 密码登录接口路径 */
const LoginByPasswordPath = '/userapi/v1/user/loginByPassword';

/** @constant {string} 修改密码接口路径 */
const ModifyPasswordPath = '/account/accountAction/modifyPassword';

/** @constant {string} 请求失败/异常的统一兜底提示 */
const RequestErrorMessage = 'Oops, something went wrong, Please try again later.';

/** @constant {number} 验证码错误的业务码：命中时错误回显到验证码字段，不弹全局提示 */
const VerifyCodeErrorCode = -533;

/** @constant {number} 用户未注册的业务码：验证码登录命中时错误回显到邮箱字段，不弹全局提示 */
const UserNotRegisteredCode = 10200;

/**
 * @constant {string} 10200 主题未配置提示时的兜底文案，与 section settings 的 default 保持一致。
 * `$$…$$` 包裹的是注册跳转文案，渲染成可点击的下划线按钮（见 #renderFieldError）。
 */
const UserNotRegisteredDefaultMessage = 'Email not Registered. $$Please Create Account.$$';

/** @constant {string} 重置密码两次输入不一致的主题未配置兜底文案，与 section settings 的 default 一致 */
const PasswordMismatchDefaultMessage = 'Passwords do not match.';

/**
 * @constant {string} 对象型业务参数名：其余参数都是字符串，只有它要求传对象。
 * @description 命令式调用传对象，声明式 data-* 只能传 JSON 字符串，解析见 #normalizeObjectParam。
 */
const ObjectApiParamKey = 'act_params';

/**
 * @constant {Array<string>} 登录/注册接口附加的业务参数名。
 * 声明式触发时按同名 data-* 自动采集（register_act ↔ data-register-act）；
 * act_params 是对象，data-act-params 需写成 JSON 字符串。
 */
const ApiParamKeys = ['register_act', 'tag', 'return_url', ObjectApiParamKey];

/**
 * 归一化对象型业务参数（目前只有 act_params）。
 *
 * - 命令式调用直接传对象，例如 { join_token: 'xxx' } → 浅拷贝一份，避免外部后续改动影响本次打开；
 * - 声明式 data-act-params 只能放字符串 → 按 JSON 解析；
 * - 数组、空值、非法 JSON 一律丢弃，不带这个参数出请求。
 *
 * @param {*} value - 参数原始值。
 * @returns {Object|null} 归一化后的对象，不可用时为 null。
 */
function normalizeObjectParam(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return { ...value };
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (error) {
    console.warn('[jky-account] act_params 不是合法 JSON', error);
    return null;
  }
}

/**
 * @constant {Object<string, string>} 各渠道的语言参数名。
 * @description 后端各渠道的路由参数不统一：Google 是 hl，其余都是 language。
 * 没登记的渠道走 default，避免新增渠道时漏配导致链接没有语言参数。
 */
const OauthLangParams = {
  google: 'hl',
  default: 'language'
};

/**
 * @constant {string} 三方登录渠道的存储键。
 * @description 回跳地址上不带渠道，绑定邮箱弹窗（jky-social-logined）的文案需要，
 * 跳转前写入 sessionStorage，由那边读取后删除。
 */
const OauthProviderStorageKey = 'jky-oauth-provider';

/**
 * @namespace FieldRules
 * @description 参与校验的字段及其校验项，key 为 input 的 name。
 * required：必填校验；email：邮箱格式校验。
 * 这里只声明结构与开关，错误文案全部来自 section settings（表单校验信息）。
 */
const FieldRules = {
  email: { required: true, email: true },
  code: { required: true },
  password: { required: true, format: true },
  currentPassword: { required: true, format: true },
  newPassword: { required: true, format: true },
  agreement: { required: true }
};

const EmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @constant {RegExp} 密码格式：6-16 位，必须同时包含字母和数字 */
const PasswordFormatPattern = /^(?=.*[A-Za-z])(?=.*\d).{6,16}$/;

/**
 * @constant {string} 自定义元素标签名。
 * @description 兼容层要按它去找页面上的组件实例。
 */
const AccountTagName = 'jky-account';

/**
 * @constant {string} 旧版全局对象名。
 * @description 存量页面都在用 window.jackeryLoginApp，见 registerLegacyApp 下方注释。
 */
const LegacyAppName = 'jackeryLoginApp';

/**
 * 取页面上已就绪的账号弹窗组件。
 * @returns {HTMLElement|null} 组件实例。
 */
function getAccountElement() {
  // 页面可能同时存在内联实例，旧入口始终优先命中 modal 实例
  const element = document.querySelector('#jky-account') || document.querySelector(AccountTagName);
  if (!(element instanceof HTMLElement)) {
    return null;
  }
  if (typeof element.open !== 'function') {
    return null;
  }
  return element;
}

/**
 * 按旧版语义打开账号弹窗：内容由这里的 content 决定，其余参数原样透传给组件的 open。
 * @param {string} content - 要展示的内容，见 AccountContents。
 * @param {Object} [options] - 旧脚本传的业务参数。
 * @returns {string|undefined} 打开后的内容类型，组件不可用时为 undefined。
 */
function openLegacyContent(content, options) {
  const element = getAccountElement();
  if (!element) return undefined;
  const settings = options && typeof options === 'object' ? options : {};
  return element.open({ ...settings, content });
}

/**
 * @namespace LegacyLoginApp
 * @description 旧版调用入口，挂到 window.jackeryLoginApp。
 */
const LegacyLoginApp = {
  /**
   * 打开登录弹窗。
   * @param {Object} [options] - 业务参数，支持 return_url / register_act / tag / act_params（对象）。
   * @returns {string|undefined} 打开后的内容类型。
   */
  modalLogin(options) {
    return openLegacyContent(AccountContents.register, options);
  },

  /**
   * 旧版在 /pages/login 上用来落地登录表单。
   * @param {Object} [options] - 业务参数，同 modalLogin。
   * @returns {string|undefined} 打开后的内容类型。
   */
  embedLogin(options) {
    return openLegacyContent(AccountContents.register, options);
  }
};

/**
 * 注册旧版全局对象。
 * @returns {void}
 */
function registerLegacyApp() {
  if (window[LegacyAppName]) return;
  window[LegacyAppName] = LegacyLoginApp;
}
registerLegacyApp();

/** @constant {string} 全局账号配置 JSON 的选择器，由 jky-account section 输出 */
const AccountConfigSelector = 'script[data-jky-account-config]';

/** @constant {Array<string>} 三方登录渠道，与 jky-account-socials.liquid 的开关一一对应 */
const SocialChannels = ['facebook', 'twitter', 'google', 'apple', 'line', 'amazon'];

/** @type {{ raw: string, value: Object|null }} 配置解析缓存；主题编辑器重渲染时只在内容变化后重新 JSON.parse */
let accountConfigCache = { raw: '', value: null };

/**
 * 读取全局账号配置（jky-account section 的 section.settings）。
 * @returns {Object|null} 配置对象，未输出或解析失败时为 null。
 */
function getAccountConfig() {
  const raw = document.querySelector(AccountConfigSelector)?.textContent ?? '';
  if (raw === accountConfigCache.raw) return accountConfigCache.value;
  let value = null;
  if (raw) {
    try {
      value = JSON.parse(raw);
    } catch (error) {
      console.warn('jky-account config parse error:', error);
    }
  }
  accountConfigCache = { raw, value };
  return value;
}

/**
 * 多行纯文本转带 <br> 的安全 HTML：先转义，再换行。
 * @param {string} value - 配置里的多行文本。
 * @returns {string}
 */
function renderConfigLines(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
}

/**
 * 按 data-* 标记把全局配置套用到 v5-login 的服务端骨架上。
 * 只处理内联实例；全局 modal 由 Liquid 直出，不需要填充。
 * 写入全部限定在 root 内，并在 customElements.define 之前同步完成，避免触发 ref 重扫。
 * @param {HTMLElement} root - 内联 jky-account 根节点。
 * @returns {void}
 */
function applyAccountConfig(root) {
  const config = getAccountConfig();
  if (!config || root.dataset.inline !== 'true') return;

  for (const node of root.querySelectorAll('[data-jky-config]')) {
    const value = config[node.dataset.jkyConfig];
    if (typeof value !== 'string' || !value) continue;
    switch (node.dataset.jkyConfigType) {
      case 'html':
        if (node.innerHTML !== value) node.innerHTML = value;
        break;
      case 'lines':
        node.innerHTML = renderConfigLines(value);
        break;
      case 'placeholder':
        if (node.getAttribute('placeholder') !== value) node.setAttribute('placeholder', value);
        break;
      default:
        // 骨架已服务端直出默认文案，值相同就不写，避免主题编辑器重放时触发 ref 重扫
        if (node.textContent.trim() !== value.trim()) node.textContent = value;
    }
  }

  for (const node of root.querySelectorAll('[data-jky-config-checked]')) {
    const value = config[node.dataset.jkyConfigChecked];
    if (typeof value === 'boolean' && node instanceof HTMLInputElement && node.checked !== value) {
      node.checked = value;
    }
  }

  for (const node of root.querySelectorAll('[data-jky-config-social]')) {
    // jky-account.css 是异步加载的，内联 display 兜底避免 CSS 到达前关闭的渠道闪一下
    const enabled = config[`social_${node.dataset.jkyConfigSocial}_enabled`] === true;
    node.hidden = !enabled;
    node.style.display = enabled ? '' : 'none';
  }

  const hasSocial = SocialChannels.some(
    (channel) => config[`social_${channel}_enabled`] === true
  );
  for (const node of root.querySelectorAll('[data-jky-config-social-group]')) {
    node.hidden = !hasSocial;
    node.style.display = hasSocial ? '' : 'none';
  }
}

/**
 * 套用（或重新套用）页面上所有内联实例的全局配置。
 * @returns {void}
 */
function applyAccountConfigToAll() {
  for (const root of document.querySelectorAll('jky-account[data-inline="true"]')) {
    if (typeof root.refreshConfig === 'function') root.refreshConfig();
    else applyAccountConfig(root);
  }
}

applyAccountConfigToAll();

if (!customElements.get(AccountTagName)) {
  customElements.define(AccountTagName, class extends Component {
    requiredRefs = ['modal'];

    /** @type {string} 当前展示的 modal 内容 */
    currentContent = AccountContents.login;

    /** @type {string} open 未指定 content 时使用的默认内容 */
    defaultContent = AccountContents.login;

    /** @type {Object<string, { id: number, button: HTMLElement, label: string }>} 各 content 的验证码倒计时 */
    #codeTimers = {};

    /** @type {Object<string, boolean>} 各 scope 的发码请求是否进行中，用于加锁避免重复发送 */
    #codeRequesting = {};

    /** @type {Object<string, Object<string, string>>} 按 FieldRules 结构组装的校验文案 */
    #fieldRules = {};

    /** @type {string} 10200（邮箱未注册）错误文案，来自主题配置，见 #resolveMessages */
    #userNotRegisteredMessage = UserNotRegisteredDefaultMessage;

    /** @type {string} 重置密码两次输入不一致的提示，来自主题配置，见 #resolveMessages */
    #passwordMismatchMessage = PasswordMismatchDefaultMessage;

    /** @type {boolean} 注册是否已进入「验证码」步骤（邮箱确认新用户后展开） */
    #registerCodeRevealed = false;

    /**
     * @type {boolean} 登录内容是否由「注册首步查新发现老用户」自动切过来。
     * 是则显示登录顶部的返回箭头（见 #syncLoginBackButton），其余切换路径不显示。
     */
    #loginBackFromRegister = false;

    /**
     * @type {{ email: string, code: string }} 身份验证步骤填写的邮箱与验证码。
     */
    #verifyPayload = { email: '', code: '' };

    /** @type {boolean} 提交请求进行中，用于加锁避免重复提交 */
    #submitting = false;

    /** @type {Element|null} 打开弹窗前的焦点元素，关闭时还原 */
    #lastFocused = null;

    /**
     * @type {Object<string, string|Object>} 本次登录/注册的业务参数（register_act / tag / return_url / act_params）。
     * act_params 是对象，其余是字符串。打开弹窗时采集，接口请求时带上。
     */
    #apiParams = { return_url: window.location.origin + window.location.pathname };

    /** 重新读取全局配置里的校验文案与业务错误文案。 */
    #refreshMessages() {
      const { rules, userNotRegisteredMessage, passwordMismatchMessage } = this.#resolveMessages();
      this.#fieldRules = rules;
      this.#userNotRegisteredMessage = userNotRegisteredMessage;
      this.#passwordMismatchMessage = passwordMismatchMessage;
    }

    /**
     * 主题编辑器重渲染后重新套用全局配置（文案 + 校验文案）。
     * @returns {void}
     */
    refreshConfig() {
      applyAccountConfig(this);
      this.#refreshMessages();
    }

    connectedCallback() {
      super.connectedCallback();
      this.#refreshMessages();
      this.mainClass = '.jky-account-main';
      this.defaultContent =
        this.dataset.defaultContent === AccountContents.register
          ? AccountContents.register
          : AccountContents.login;

      this.refs.modal.addEventListener('input', this.#onFieldInput);
      this.refs.modal.addEventListener('submit', this.#onFormSubmit);
      this.showContent(this.defaultContent);
      this.#syncObtainCodeState();
      // 内联表单不会走 open()，三方登录链接在这里完成重写
      if (this.dataset.inline === 'true') this.#syncOauthLinks();
    }

    disconnectedCallback() {
      super.disconnectedCallback();
      this.refs.modal?.removeEventListener('input', this.#onFieldInput);
      this.refs.modal?.removeEventListener('submit', this.#onFormSubmit);
      // 组件可能在弹窗打开状态下被移除，这里兜底摘掉键盘监听
      document.removeEventListener('keydown', this.#onKeydown);
      // 组件卸载时清掉未结束的倒计时，避免定时器泄漏
      for (const scope of Object.keys(this.#codeTimers)) {
        clearInterval(this.#codeTimers[scope].id);
        delete this.#codeTimers[scope];
      }
      this.#unlockScroll();
    }

    /**
     * 打开账号 modal，同时采集本次登录/注册要带的业务参数（register_act / tag / return_url）。
     * 支持三种调用方式：
     * 1. `open('register')` —— 直接指定内容。
     * 2. `open({ content: 'register' })` —— 对应声明式写法
     *    `on:click="#jky-account/open?content=register"`。
     * 3. `open()` / `open(event)` —— 不指定内容时使用默认内容
     *    （声明式写法 `on:click="#jky-account/open"` 会传入事件对象）
     *
     * 业务参数可在 options 里直接传：`open({ content: 'register', register_act: 'MB-Register', tag: 'vip' })`；
     * 声明式触发时则从触发元素上的 data-* 自动采集（见 #resolveApiParams）。
     *
     * @param {Object|string|Event} [options] - 打开参数，可携带 register_act / tag / return_url / act_params（对象）。
     * @param {Event} [event] - 声明式触发的原生事件。
     * @returns {string} 打开后展示的内容类型。
     */
    open(options = {}, event) {
      // 内联实例常驻页面，不能被旧入口当成弹窗打开
      if (this.dataset.inline === 'true') return this.currentContent;
      const modal = this.refs.modal;
      if (!(modal instanceof HTMLElement)) {
        console.warn('jky-account: ref="modal" 元素缺失');
        return this.currentContent;
      }
      // 声明式不带参数时（on:click="/open"）事件会落在第一个参数上，这里统一位置
      const settings = options instanceof Event ? {} : options;
      const source = options instanceof Event ? options : event;
      const wasHidden = modal.hasAttribute('hidden');

      this.#apiParams = this.#resolveApiParams(settings, source);
      this.#syncOauthLinks();
      this.showContent(this.#resolveContent(settings));
      this.#lockScroll();

      modal.removeAttribute('hidden');
      this.refs.backdrop?.removeAttribute('hidden');
      this.classList.add('active');
      if (wasHidden) this.#trackView();
      // 弹窗打开期间才监听 ESC，关闭时移除（见 #handleClosed），避免全局常驻一个键盘监听
      document.addEventListener('keydown', this.#onKeydown);
      // 焦点移入弹窗，否则键盘用户的焦点还留在弹窗后面的页面上
      this.#lastFocused = document.activeElement;
      modal.focus({ preventScroll: true });
      return this.currentContent;
    }

    /**
     * 关闭账号 modal 并复位内部状态
     */
    close() {
      if (this.dataset.inline === 'true') return;
      this.#handleClosed();
      this.#resetState();
      if (this.#lastFocused instanceof HTMLElement) {
        this.#lastFocused.focus({ preventScroll: true });
      }
      this.#lastFocused = null;
    }

    /**
     * 切换 modal 中显示的内容。
     *
     * 真正切到另一个 content 时清空离开的那个面板（输入值、错误态、勾选默认值、
     * 密码可见性），避免下次切回来还留着上一次的密码/验证码。只清旧面板、不清新面板，
     * 跨步骤带值（#fillEmail）在 showContent 之后执行，正好落在干净的面板上。
     *
     * 声明式写法：`on:click="#jky-account/showContent?content=register"`。
     * @param {Object|string|Event} [content] - 内容类型或 { content }。
     * @returns {string} 切换后的内容类型。
     */
    showContent(content = this.currentContent) {
      const previous = this.currentContent;
      this.currentContent = this.#normalizeContent(content);
      this.dataset.content = this.currentContent;
      if (previous !== this.currentContent) this.#clearContentFields(previous);
      // 目标不是登录时，「从注册切过来」的来源标记作废——返回箭头的资格只在切到登录前有效
      if (this.currentContent !== AccountContents.login) this.#loginBackFromRegister = false;
      // 离开注册内容时收起验证码字段，下次进入重新从「填写邮箱」开始
      if (this.currentContent !== AccountContents.register) this.#resetRegisterCode();
      for (const key of Object.values(AccountContents)) {
        const panel = this.refs[`${key}Content`];
        const tab = this.refs[`${key}Tab`];
        const isActive = key === this.currentContent;
        panel?.toggleAttribute('hidden', !isActive);
        panel?.classList.toggle('is-active', isActive);
        tab?.classList.toggle('is-active', isActive);
        tab?.setAttribute('aria-selected', String(isActive));
        this.#togglePanelFields(panel, isActive);
      }
      this.#syncLoginBackButton();
      if (previous !== this.currentContent && !this.refs.modal?.hasAttribute('hidden')) this.#trackView();
      return this.currentContent;
    }

    #trackView() {
      const module = AccountViewModules[this.currentContent];
      if (!module) return;
      try {
        if (window.dataLayer && typeof gaPushDataLayer === 'function') {
          gaPushDataLayer('password_free_login_user_view', { module });
        }
      } catch (error) {
        console.warn('jky-account: tracking failed', error);
      }
    }

    /**
     * 同步登录内容顶部返回箭头的显隐。
     *
     * 只在「注册首步查新发现老用户 → 自动切到登录」这条路径上显示（#handleRegister 置标记）：
     * 这时候它的语义是「回到刚才的注册流程」。直接打开登录、点「Log in here」或从其它
     * 面板切过来都没有这个语义，不显示，避免让人以为点了会去注册。
     *
     * @returns {void}
     */
    #syncLoginBackButton() {
      const button = this.refs.loginBackButton;
      if (!(button instanceof HTMLButtonElement)) return;
      const visible = this.currentContent === AccountContents.login && this.#loginBackFromRegister;
      button.toggleAttribute('hidden', !visible);
    }

    #handleRedirectLogin(data = {}) {
      // if(location.origin.indexOf(".jackery.com") === -1) { // 非jackery.com主域下：兼容处理 - JP 
      //     location.href = `${pageInfo?.account_url}?jkyAppLogin=1&user_token=${data?.jackery_token}&id_token=${data.id_token}&mulitipass=${data?.redirect_url}`
      // } else {
      //     window.location.href = data.redirect_url 
      // }
      window.location.href = data.redirect_url 
    }

    /**
     * 同步面板内表单控件的可用状态。
     *
     * 四个面板的 input 同处一个文档：hidden 只让它不可见，浏览器仍把它当作可自动填充的字段，
     * 于是切到某个面板时会发现输入框里已经被填进了别的值（code 框被填成邮箱）。
     * 非当前面板整体禁用后不会被自动填充，也不会被 Tab 走到；value 不受影响，切回来仍在。
     *
     * @param {HTMLElement|null|undefined} panel - 面板容器。
     * @param {boolean} enabled - 是否为当前面板。
     */
    #togglePanelFields(panel, enabled) {
      for (const field of panel?.querySelectorAll('input, select, textarea') ?? []) {
        field.disabled = !enabled;
      }
    }

    /**
     * 切换指定密码输入框内容的可见状态。
     * 声明式写法：`on:click="#jky-account/togglePassword?scope=new"`。
     * @param {{ scope?: string }} [options] - scope：`login`（默认）| `current` | `new`。
     * @returns {boolean} 切换后密码是否可见。
     */
    togglePassword(options = {}) {
      const scope = options?.scope in PasswordScopes ? options.scope : 'login';
      const input = this.refs[PasswordScopes[scope].input];
      if (!(input instanceof HTMLInputElement)) return false;
      const visible = input.type !== 'text';
      input.type = visible ? 'text' : 'password';

      const toggle = this.refs[PasswordScopes[scope].toggle];
      if (toggle) {
        toggle.setAttribute('aria-pressed', String(visible));
        toggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
      }
      return visible;
    }

    /**
     * 点击「获取验证码」：邮箱未填或格式不正确时只做校验提示，通过后请求发码接口，
     * 接口成功才启动倒计时。
     * 声明式写法：`on:click="#jky-account/obtainCode?scope=login"`。
     * @param {{ scope?: string }} [options] - scope：`login`（默认）| `verify` | `register`。
     * @returns {boolean} 是否通过了邮箱校验并发起了发码请求（不代表发码成功）。
     */
    obtainCode(options = {}) {
      const scope = options?.scope in CodeScopes ? options.scope : 'login';
      const emailInput = this.refs[CodeScopes[scope].email];
      const button = this.refs[CodeScopes[scope].button];
      if (!(emailInput instanceof HTMLInputElement) || !button) return false;
      // 倒计时进行中或发码请求未结束时忽略重复点击
      if (this.#codeTimers[scope] || this.#codeRequesting[scope]) return false;

      // 邮箱不合法：复用字段校验，标红并展示错误文案，不发送验证码
      if (!this.#validateField(emailInput)) return false;
      this.#sendEmailCode(scope, emailInput.value.trim());
      return true;
    }

    /**
     * 发送邮箱验证码：GET {window.pageInfo.api}/userapi/v1/sendAccountEmail?email=&type= 。
     * type 由 scope 决定：login 免密登录(8)、verify 安全验证(3)、register 注册验证(2)。
     * content 为 login 时额外带 isLogin=true；其它内容（verify / register）不带该参数。
     * 成功才启动倒计时；失败或异常走 #pushError 提示，且不启动倒计时，
     * 避免接口没发出去却进入 60 秒冷却。其中 10200（邮箱未注册）不弹全局提示，
     * 改为把错误标在邮箱字段上，与 #loginByCode 的处理保持一致。
     * @param {string} scope - CodeScopes 的 key。
     * @param {string} email - 收件邮箱。
     * @returns {Promise<boolean>} 是否发送成功。
     */
    async #sendEmailCode(scope, email) {
      const button = this.refs[CodeScopes[scope].button];
      this.#codeRequesting[scope] = true;
      this.#setLoading(button, true);
      try {
        const params = {
          email,
          type: CodeScopes[scope].type
        };
        if (this.currentContent === AccountContents.login) {
          params.isLogin = true;
        }
        const result = await requestGet(SendEmailCodePath, params);

        if (result?.code !== 200) {
          console.warn('[jky-account] 验证码发送失败', result);
          if (result?.code === UserNotRegisteredCode) {
            // 10200：邮箱未注册——错误标在邮箱字段上，与登录提交（#loginByCode）的处理保持一致。
            // 文案以主题配置为准（settings error_email_not_registered），配置留空时才退回 JS 兜底常量；
            // 不采用后端 message，避免同一错误在不同店铺/语言下文案不一致
            this.setFieldError('email', this.#userNotRegisteredMessage);
          } else {
            this.#pushError(result?.message || RequestErrorMessage);
          }
          return false;
        }
        if (button) this.#startCodeCountdown(scope, button);
        return true;
      } catch (error) {
        console.error('[jky-account] 验证码发送请求失败', error);
        this.#pushError(RequestErrorMessage);
        return false;
      } finally {
        delete this.#codeRequesting[scope];
        this.#setLoading(button, false);
      }
    }



    /**
     * 提交当前 content：先校验，通过后按 content 分发到对应的处理流程。
     * 声明式写法：`on:click="#jky-account/submit"`。
     * @returns {boolean} 校验是否通过；通过后再由对应 handle 走接口流程。请求未结束时返回 false。
     */
    submit() {
      // 上一次请求未结束则忽略本次点击，避免重复提交
      if (this.#submitting || !this.validate()) return false;
      this.#dispatchSubmit();
      return true;
    }

    /**
     * 注册流程进入下一步：确认为新用户后展开邮箱验证码字段。
     * 邮箱查新接口返回新用户时由 #handleRegister 调用；老用户则静默切换到登录 content。
     * @returns {boolean} 是否成功展开（已是展开状态时返回 false）。
     */
    continueRegister() {
      const field = this.refs.registerCodeField;
      if (!field || this.#registerCodeRevealed) return false;
      field.removeAttribute('hidden');
      this.#registerCodeRevealed = true;
      this.#syncObtainCodeState();
      return true;
    }

    /**
     * 在指定字段上回显或清除错误，用于接口返回的业务校验结果（如「密码错误」）。
     *
     * @param {string} name - 字段的 name，如 'password' / 'email' / 'code'。
     * @param {string} [message] - 错误文案；留空或传空字符串表示清除错误态。
     * @param {{ content?: string }} [options] - content：目标 content，默认当前 content。
     * @returns {boolean} 是否命中并更新了该字段。
     */
    setFieldError(name, message = '', options = {}) {
      const content = options?.content in AccountContents ? options.content : this.currentContent;
      const panel = this.refs[`${content}Content`];
      const input = [...(panel?.querySelectorAll('.jky-account__field input') ?? [])].find(
        (field) => field.name === name
      );

      if (!(input instanceof HTMLInputElement)) return false;
      this.#setFieldError(input, String(message));
      return true;
    }

    /**
     * 校验当前 content 内的所有受控字段，未通过时逐项标红并展示错误文案。
     *
     * @returns {boolean} 是否全部通过。
     */
    validate() {
      const panel = this.refs[`${this.currentContent}Content`];
      const fields = panel?.querySelectorAll('.jky-account__field input') ?? [];

      let valid = true;
      for (const field of fields) {
        if (this.#isFieldSkipped(field)) continue;
        if (!this.#validateField(field)) valid = false;
      }
      return valid;
    }

    /**
     * 判断字段当前是否需要参与校验，两种情况跳过：
     * 1. 字段被隐藏——如注册面板尚未展开的验证码字段；
     * 2. 标记了 data-final-field 且注册未进入最终步骤——如注册首步不校验隐私协议。
     *
     * @param {HTMLInputElement} input
     * @returns {boolean} 是否跳过。
     */
    #isFieldSkipped(input) {
      const wrapper = input.closest('.jky-account__field');
      if (!wrapper) return true;
      if (wrapper.hasAttribute('hidden')) return true;
      const isRegisterFirstStep = this.currentContent === AccountContents.register && !this.#registerCodeRevealed;
      return isRegisterFirstStep && wrapper.hasAttribute('data-final-field');
    }

    /**
     * modal 是否处于打开状态。
     * @returns {boolean}
     */
    get isOpen() {
      const modal = this.refs.modal;
      return modal instanceof HTMLElement && !modal.hasAttribute('hidden');
    }

    /**
     * 解析 open 的内容参数。
     * @param {Object|string|Event} options - open 入参。
     * @returns {string} 内容类型。
     */
    #resolveContent(options) {
      if (options instanceof Event) return this.defaultContent;
      if (typeof options === 'string') return options;
      const content = options?.content;
      return typeof content === 'string' && content ? content : this.defaultContent;
    }

    /**
     * 采集本次登录/注册的业务参数（register_act / tag / return_url / act_params）。
     *
     * 取值优先级：外部调用传入的 options → 触发元素上同名的 data-* 属性
     * （data-register-act → register_act）→ return_url 兜底为当前页面路径。
     * 没取到的参数直接不传，不与上一次打开的结果叠加，避免上一入口的标签带到下一入口。
     * act_params 是对象：options 里直接收对象，data-act-params 里收 JSON 字符串（见 normalizeObjectParam）。
     *
     * @param {Object} options - open() 的调用参数。
     * @param {Event} [event] - 声明式触发的原生事件，target 为触发元素。
     * @returns {Object<string, string|Object>} 非空的参数集合。
     */
    #resolveApiParams(options, event) {
      const trigger = event?.target instanceof Element ? event.target : null;
      const params = {};
      for (const key of ApiParamKeys) {
        const camel = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        const value = options?.[key] ?? options?.[camel] ?? trigger?.dataset[camel];
        if (key === ObjectApiParamKey) {
          const object = normalizeObjectParam(value);
          if (object && Object.keys(object).length) params[key] = object;
          continue;
        }
        if (typeof value === 'string' && value.trim()) params[key] = value.trim();
      }

      if (!params.return_url) {
        params.return_url = window.location.origin + window.location.pathname;
      }
      return params;
    }

    /**
     * 重写三方登录链接的 href：{api}/account/oauthAction/render/{渠道}?{语言参数}&业务参数。
     *
     * URLSearchParams 会把对象直接转成 "[object Object]"，所以对象型参数（act_params）
     * 先 JSON 序列化成字符串再塞进 query；接口 body 里仍保留原始对象。
     *
     * @returns {void}
     */
    #syncOauthLinks() {
      const api = window?.pageInfo?.api;
      if (!api) return;
      const lang = window?.pageInfo?.lang ?? '';
      for (const link of this.refs.modal.querySelectorAll('[data-oauth]')) {
        const provider = link.dataset.oauth;
        const langParam = OauthLangParams[provider] ?? OauthLangParams.default;
        const query = new URLSearchParams({ [langParam]: lang });
        for (const [key, value] of Object.entries(this.#apiParams)) {
          query.set(key, value && typeof value === 'object' ? JSON.stringify(value) : value);
        }
        const context = window.JackeryVisitor?.snapshot();
        if (context?.vid) query.set('vid', context.vid);
        if (context?.gaClientId) query.set('gaClientId', context.gaClientId);
        link.href = `${api}/account/oauthAction/render/${provider}?${query.toString()}&shopifyShopId=${window?.pageInfo?.shopId ?? ''}`;
        // 回跳地址上不带渠道，而绑定邮箱弹窗（jky-social-logined）的文案要带上渠道名，
        // 所以跳走前存一份，由那边读取后自行删除
        link.addEventListener('click', async event => {
          try {
            window.sessionStorage.setItem(OauthProviderStorageKey, provider);
          } catch (_) {
            // 隐私模式下 sessionStorage 可能不可写，那边会退回默认渠道文案
          }
          if (!window.JackeryVisitor || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
          event.preventDefault();
          const url = new URL(link.href);
          url.searchParams.delete('vid');
          url.searchParams.delete('gaClientId');
          const params = await window.JackeryVisitor.enrich(url.toString(), {});
          for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
          window.location.href = url.toString();
        });
      }
    }

    /**
     * 归一化内容参数，非法值回退到当前内容。
     * @param {Object|string|Event} content - 内容参数。
     * @returns {string} 合法的内容类型。
     */
    #normalizeContent(content) {
      if (content instanceof Event) return this.currentContent;
      const value = typeof content === 'string' ? content : content?.content;
      return Object.values(AccountContents).includes(value) ? value : this.currentContent;
    }

    /**
     * 启动验证码倒计时，期间按钮文案替换为剩余秒数。
     * @param {string} scope - CodeScopes 的 key。
     * @param {HTMLElement} button - 「获取验证码」按钮。
     */
    #startCodeCountdown(scope, button) {
      this.#clearCodeCountdown(scope);
      const label = button.textContent;
      let remaining = CodeCountdownSeconds;
      button.textContent = `${remaining}s`;

      const id = setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          button.textContent = `${remaining}s`;
          return;
        }
        this.#clearCodeCountdown(scope);
      }, 1000);
      this.#codeTimers[scope] = { id, button, label };
    }

    /**
     * 结束指定 content 的倒计时，还原按钮文案并重新同步可用状态。
     * @param {string} scope - CodeScopes 的 key。
     */
    #clearCodeCountdown(scope) {
      const timer = this.#codeTimers[scope];
      if (!timer) return;
      clearInterval(timer.id);
      delete this.#codeTimers[scope];
      timer.button.textContent = timer.label;
      this.#syncObtainCodeState();
    }

    /**
     * 读取全局配置（data-jky-account-config）里的表单校验文案 + 接口业务错误文案。
     *
     * 校验部分按 FieldRules 声明的结构组装成 { 字段: { 校验项: 文案 } }，
     * config.fieldRules 需与 FieldRules 同名；取不到的项为空字符串，即该项不提示、
     * 也不触发对应校验，文案统一由 section settings 提供，JS 内不保留默认值。
     *
     * 不走字段规则表的错误文案单独分组，与校验文案共用同一个配置对象：
     * - loginErrors.userNotRegistered：10200（邮箱未注册）；
     * - resetErrors.passwordMismatch：重置密码两次输入不一致。
     * 这类文案 JS 保留兜底默认值（与 schema 的 default 一致），配置留空时不会变成空提示。
     *
     * @returns {{
     *   rules: Object<string, Object<string, string>>,
     *   userNotRegisteredMessage: string,
     *   passwordMismatchMessage: string
     * }}
     */
    #resolveMessages() {
      const messages = getAccountConfig()?.fieldRules;

      const rules = {};
      for (const [name, types] of Object.entries(FieldRules)) {
        const rule = {};
        for (const key of Object.keys(types)) {
          const value = messages?.[name]?.[key];
          rule[key] = typeof value === 'string' ? value : '';
        }
        rules[name] = rule;
      }

      const configured = messages?.loginErrors?.userNotRegistered;
      const mismatch = messages?.resetErrors?.passwordMismatch;
      return {
        rules,
        userNotRegisteredMessage:
          typeof configured === 'string' && configured
            ? configured
            : UserNotRegisteredDefaultMessage,
        passwordMismatchMessage:
          typeof mismatch === 'string' && mismatch ? mismatch : PasswordMismatchDefaultMessage
      };
    }

    /**
     * 收起注册面板的验证码字段，回到「填写邮箱」首步。
     *
     * 切换离开注册 content 与复位组件时调用，避免下次进入跳过邮箱查新用户的环节。
     * 不看 #registerCodeRevealed 直接收：收起的结果与当前是否展开无关，
     * 看标志位反而会漏掉「字段被展开但标志位没跟上」的情况。
     */
    #resetRegisterCode() {
      this.refs.registerCodeField?.setAttribute('hidden', '');
      this.#registerCodeRevealed = false;
    }

    /**
     * 按邮箱格式同步「获取验证码」按钮的可用状态（aria-disabled）。
     * 倒计时中的按钮不参与同步，保持可用色。
     */
    #syncObtainCodeState() {
      for (const [scope, { email, button }] of Object.entries(CodeScopes)) {
        const emailInput = this.refs[email];
        const codeButton = this.refs[button];
        if (!(emailInput instanceof HTMLInputElement) || !codeButton) continue;
        if (this.#codeTimers[scope]) continue;

        const disabled = !EmailPattern.test(emailInput.value.trim());
        codeButton.setAttribute('aria-disabled', String(disabled));
      }
    }

    /**
     * 把邮箱回填到指定 content 的输入框。
     *
     * 用于跨步骤带值（注册查到老用户切登录、重置成功回密码登录），用户不用重复输入。
     * 程序化赋值不会触发 input 事件，所以这里手动清掉可能残留的错误态，
     * 并同步「获取验证码」的可用状态。
     * @param {string} email - 已填写的邮箱。
     * @param {string} [content] - 目标 content，默认验证码登录。
     */
    #fillEmail(email, content = AccountContents.login) {
      const input = this.refs[EmailInputRefs[content]];
      if (!(input instanceof HTMLInputElement) || !email) return;
      input.value = email;
      if (input.hasAttribute('aria-invalid')) this.#setFieldError(input, '');
      this.#syncObtainCodeState();
    }

    /**
     * 按当前 content 分发提交处理，各 content 的流程差异收敛到对应 handle 内。
     * 需要发请求的 content 加锁：请求期间按钮禁用并转圈，由各 handle 自行解锁。
     * 身份验证 content 只切面板，不加锁也不置 loading——没有请求就没有要等待的东西，
     * 加了反而会因为没人解锁把后续提交全部挡住（submit() 依赖 #submitting 判断）。
     * content 在发起前取快照——handle 内部可能切面板，之后取到的是新面板。
     * @returns {Promise<void>}
     */
    async #dispatchSubmit() {
      const content = this.currentContent;
      const needLoading = content !== AccountContents.verify;
      if (needLoading) {
        this.#submitting = true;
        this.#setLoading(this.#getSubmitButton(content), true);
      }

      try {
        switch (content) {
          case AccountContents.password:
            await this.#handlePasswordLogin();
            break;
          case AccountContents.verify:
            await this.#handleVerify();
            break;
          case AccountContents.reset:
            await this.#handleResetPassword();
            break;
          case AccountContents.register:
            await this.#handleRegister();
            break;
          default:
            await this.#handleLogin();
        }
      } finally {

      }
    }

    /**
     * 取指定 content 的提交按钮。
     * @param {string} [content] - 默认当前 content。
     * @returns {HTMLButtonElement|null}
     */
    #getSubmitButton(content = this.currentContent) {
      const button = this.refs[`${content}Content`]?.querySelector('.jky-account__submit');
      return button instanceof HTMLButtonElement ? button : null;
    }

    /**
     * 切换按钮的 loading 态：禁用点击并前置一个转圈动画。
     * 提交按钮与「获取验证码」按钮共用。
     * @param {HTMLButtonElement|null} button
     * @param {boolean} loading
     */
    #setLoading(button, loading) {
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
     * 解锁提交按钮并清掉提交锁。
     * @param {string} content - 要解锁的 content。
     */
    #unlockSubmit(content) {
      this.#submitting = false;
      this.#setLoading(this.#getSubmitButton(content), false);
    }

    /**
     * 登录（邮箱 + 验证码）处理。
     */
    async #handleLogin() {
      const content = AccountContents.login;
      const result = await this.#loginByCode(
        {
          email: this.#getFieldValue('email', content),
          verificationCode: this.#getFieldValue('code', content),
          shopify_shop_id: window?.pageInfo?.shopId,
          ...this.#apiParams,
          isLogin: true
        },
        content
      );

      if (!result.ok) {
        this.#unlockSubmit(content);
        return;
      }

      this.#saveAuth(result.result?.data);
      const redirectUrl = result.result?.data?.redirect_url;
      if (!redirectUrl) {
        this.#unlockSubmit(content);
        return;
      }
      this.#handleRedirectLogin(result.result?.data)
    }

    /**
     * 登录成功后保存凭证：jackery_token → USER_TOKEN_KEY，id_token → USER_ID_KEY。
     * @param {{ jackery_token?: string, id_token?: string }} [data] - 接口返回的 data。
     */
    #saveAuth(data) {
      const utils = window.Jackery?.Utils;
      if (typeof utils?.cookie?.set !== 'function') {
        console.warn('[jky-account] Jackery.Utils.cookie 未就绪，登录凭证未保存');
        return;
      }
      if (data?.jackery_token) utils.cookie.set(USER_TOKEN_KEY, data.jackery_token);
      if (data?.id_token) utils.cookie.set(USER_ID_KEY, data.id_token);
    }

    /**
     * 验证码登录：POST {window.pageInfo.api}/userapi/v1/user/loginByCode 。
     *
     * 两类业务错误不弹全局提示，改为标在出错字段上：出错的是哪个框、
     * 要改的也是哪个框，提示贴在下边比飘在页面顶部好定位。
     * - -533：验证码错误 → 标在验证码字段；
     * - 10200：邮箱未注册 → 标在邮箱字段，引导用户改邮箱或去注册。
     * 其余错误码仍走 #pushError。
     *
     * @param {Object} payload - 登录参数（email、code 及业务参数）。
     * @param {string} [content] - 字段错误回显到哪个 content，默认验证码登录。
     * @returns {Promise<{ ok: boolean }>} ok 为 false 表示已提示过失败。
     */
    async #loginByCode(payload, content = AccountContents.login) {
      try {
        const result = await requestPost(LoginByCodePath, payload);
        if (result?.code !== 200) {
          if (result?.code === VerifyCodeErrorCode) {
            this.setFieldError('code', result?.message || RequestErrorMessage, { content });
          } else if (result?.code === UserNotRegisteredCode) {
            // 文案以主题配置为准（settings error_email_not_registered），配置留空时用 JS 兜底常量
            this.setFieldError('email', this.#userNotRegisteredMessage, { content });
          } else {
            this.#pushError(result?.message || RequestErrorMessage);
          }
          return { ok: false, result };
        }
        return { ok: true, result };
      } catch (error) {
        this.#pushError(RequestErrorMessage);
        return { ok: false, error };
      }
    }

    /**
     * 密码登录 content（邮箱 + 密码）提交处理：先取公钥加密密码，成功后保存凭证并跳转。
     */
    async #handlePasswordLogin() {
      const content = AccountContents.password;
      const email = this.#getFieldValue('email', content);
      let password = '';
      try {
        password = await getPublicKeyAndEncode(
          this.#getFieldValue('password', content),
          email,
          PublicKeyMethods.login
        );
      } catch (error) {
        this.#pushError(RequestErrorMessage);
        this.#unlockSubmit(content);
        return;
      }

      const result = await this.#loginByPassword({
        email,
        password,
        shopify_shop_id: window?.pageInfo?.shopId,
        ...this.#apiParams
      });
      if (!result.ok) {
        this.#unlockSubmit(content);
        return;
      }

      this.#saveAuth(result.result?.data);
      const redirectUrl = result.result?.data?.redirect_url;
      if (!redirectUrl) {
        this.#unlockSubmit(content);
        return;
      }
      this.#handleRedirectLogin(result.result?.data)
    }

    /**
     * 密码登录：POST {window.pageInfo.api}/userapi/v1/user/loginByPassword 。
     * @param {Object} payload - 登录参数（email、password 及业务参数）。
     * @returns {Promise<{ ok: boolean }>} ok 为 false 表示已提示过失败。
     */
    async #loginByPassword(payload) {
      try {
        const result = await requestPost(LoginByPasswordPath, payload);
        if (result?.code !== 200) {
          this.#pushError(result?.message || RequestErrorMessage);
          return { ok: false, result };
        }
        return { ok: true, result };
      } catch (error) {
        this.#pushError(RequestErrorMessage);
        return { ok: false, error };
      }
    }

    /**
     * 身份验证 content 提交处理：这一步不调接口。
     * 邮箱与验证码的校验放到下一步「修改密码」提交时由接口一并处理，
     * 这里通过字段校验（submit() 已先跑 validate()）后暂存邮箱与验证码，再进下一步。
     */
    #handleVerify() {
      const content = AccountContents.verify;
      this.#verifyPayload = {
        email: this.#getFieldValue('email', content),
        code: this.#getFieldValue('code', content)
      };
      this.showContent(AccountContents.reset);
    }

    /**
     * 修改密码 content 提交：成功后清空本面板的密码输入，回到密码登录 content 并回填邮箱。
     */
    async #handleResetPassword() {
      const content = AccountContents.reset;
      const password = this.#getFieldValue('currentPassword', content);
      const passwordConfirm = this.#getFieldValue('newPassword', content);

      // 两次输入不一致：标在第二个密码框上（newPassword）
      if (password !== passwordConfirm) {
        this.setFieldError('newPassword', this.#passwordMismatchMessage, { content });
        this.#submitting = false;
        this.#setLoading(this.#getSubmitButton(content), false);
        return;
      }
      const email = this.#verifyPayload.email;
      let ok = false;
      try {
        const encodedPassword = await getPublicKeyAndEncode(password, email, PublicKeyMethods.login);
        const result = await this.#modifyPassword({
          email,
          verificationCode: this.#verifyPayload.code,
          verificationCodeType: '3',
          password: encodedPassword
        });
        ok = result.ok;
      } catch (error) {
        this.#pushError(RequestErrorMessage);
      } finally {
        this.#submitting = false;
        this.#setLoading(this.#getSubmitButton(content), false);
        this.#verifyPayload = { email: '', code: '' };
      }

      if (ok) {
        // 切到密码登录时 showContent 会清空离开的 reset 面板（含密码明文状态）
        this.showContent(AccountContents.password);
        this.#fillEmail(email, AccountContents.password);
      }
    }

    /**
     * 修改密码：POST {window.pageInfo.api}/accountAction/modifyPassword 。
     *
     * 这个接口的错误文案字段是 msg（其它接口用 message）：非 200 时优先显示后端 msg，
     * msg 缺失或为空才退回默认错误文案；请求异常同样用默认文案。
     *
     * @param {Object} payload - 修改密码参数（验证码、当前密码、新密码）。
     * @returns {Promise<{ ok: boolean }>} ok 为 false 表示已提示过失败。
     */
    async #modifyPassword(payload) {
      try {
        const result = await requestPost(ModifyPasswordPath, payload);
        if (result?.code !== 200) {
          this.#pushError(result?.msg || RequestErrorMessage);
          return { ok: false, result };
        }
        return { ok: true, result };
      } catch (error) {
        this.#pushError(RequestErrorMessage);
        return { ok: false, error };
      }
    }

    /**
     * 注册 content 提交处理：分两步。
     * 首步查邮箱是否为新用户——新用户展开验证码字段，老用户静默切到登录；
     * 第二步才真正提交注册，成功后同 #handleLogin，不解锁、直接跳 redirect_url。
     */
    async #handleRegister() {
      const content = AccountContents.register;
      const email = this.#getFieldValue('email', content);

      // 首步：邮箱查新
      if (!this.#registerCodeRevealed) {
        const result = await this.#handleCheckExist(email);
        if (!result.ok) return;
        // 老用户：不做提示，切到登录并把已填邮箱带过去；
        // 先置来源标记再切，返回箭头只在这条路径上出现（见 #syncLoginBackButton）
        if (!result.isNewUser) {
          this.#loginBackFromRegister = true;
          this.showContent(AccountContents.login);
          this.#fillEmail(email);
          return;
        }
        this.continueRegister();
        return;
      }

      // 第二步：提交注册
      const result = await this.#loginByCode(
        {
          email,
          verificationCode: this.#getFieldValue('code', content),
          shopify_shop_id: window?.pageInfo?.shopId,
          subscribe: this.#getFieldValue('subscribe', content) ? 1 : 0,
          ...this.#apiParams
        },
        content
      );
      if (!result.ok) {
        this.#unlockSubmit(content);
        return;
      }
      this.#saveAuth(result.result?.data);
      const redirectUrl = result.result?.data?.redirect_url;
      if (!redirectUrl) {
        this.#unlockSubmit(content);
        return;
      }
      this.#handleRedirectLogin(result.result?.data)
    }

    /**
     * 邮箱查新：调用 /userapi/v1/user/exist 判断邮箱是否已注册。
     * 接口返回 { code, data, message }，data 为布尔值：
     * true 表示邮箱已注册（老用户），false 表示未注册（新用户）。
     * 请求失败或异常不抛错，统一走 #pushError 弹提示，并让提交锁在 finally 里正常解锁。
     *
     * @param {string} email - 待查的邮箱。
     * @returns {Promise<{ ok: boolean, isNewUser?: boolean }>} ok 为 false 表示已提示过失败，流程中止。
     */
    async #handleCheckExist(email) {
      try {
        const result = await requestGet(CheckExistPath, { email });
        if (result?.code !== 200 || typeof result.data !== 'boolean') {
          this.#pushError(result?.message || RequestErrorMessage);
          return { ok: false };
        }
        return { ok: true, isNewUser: result.data === false };
      } catch (error) {
        this.#pushError(RequestErrorMessage);
        return { ok: false };
      } finally {
        const content = AccountContents.register;
        const button = this.#getSubmitButton(content);
        this.#submitting = false;
        this.#setLoading(button, false);
      }
    }

    /**
     * 统一的请求异常提示：走全局 toast（window.pushErrorMessage）。
     * @param {string} message - 提示文案。
     */
    #pushError(message) {
      if (typeof window.pushErrorMessage === 'function') {
        window.pushErrorMessage(message);
        return;
      }
      console.warn('[jky-account]', message);
    }

    /**
     * 读取指定 content 内某个字段的值。
     * @param {string} name - input 的 name。
     * @param {string} [content] - 默认当前 content。
     * @returns {string|boolean} 复选框返回是否勾选，其余返回去空格后的字符串。
     */
    #getFieldValue(name, content = this.currentContent) {
      const panel = this.refs[`${content}Content`];
      const input = [...(panel?.querySelectorAll('.jky-account__field input') ?? [])].find(
        (field) => field.name === name
      );
      if (!(input instanceof HTMLInputElement)) return '';
      return input.type === 'checkbox' ? input.checked : input.value.trim();
    }

    /**
     * 校验单个字段，并把结果同步到输入框与错误文案上。
     * @param {HTMLInputElement} input
     * @returns {boolean} 是否通过。
     */
    #validateField(input) {
      const rule = this.#fieldRules[input.name];
      if (!rule) return true;
      // 复选框以 checked 作为「已填」，文本框以非空字符串作为「已填」。
      const isCheckbox = input.type === 'checkbox';
      const filled = isCheckbox ? input.checked : input.value.trim();
      const message = !filled
        ? rule.required
        : !isCheckbox && rule.email && !EmailPattern.test(input.value.trim())
          ? rule.email
          : !isCheckbox && rule.format && !PasswordFormatPattern.test(input.value.trim())
            ? rule.format
            : '';

      this.#setFieldError(input, message);
      return !message;
    }

    /**
     * 标记或清除字段的错误态。
     * @param {HTMLInputElement} input
     * @param {string} message - 错误文案，空字符串表示清除。
     */
    #setFieldError(input, message) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
      } else {
        input.removeAttribute('aria-invalid');
      }
      const error = input.closest('.jky-account__field')?.querySelector('.jky-account__error');
      if (!error) return;
      this.#renderFieldError(error, input, message);
      if (message) {
        error.removeAttribute('hidden');
      } else {
        error.setAttribute('hidden', '');
      }
    }

    /**
     * 渲染字段错误文案。
     *
     * 文案里 `$$…$$` 包裹的片段会渲染成可点击的按钮（下划线样式），点击切到注册 content
     * 并把当前邮箱带过去——10200（邮箱未注册）就是这种文案：
     * 「Email not Registered. $$Please Create Account.$$」。
     * 不含 `$$` 的普通文案整体按纯文本写入，行为和以前一致。
     *
     * @param {HTMLElement} error - `.jky-account__error` 元素。
     * @param {HTMLInputElement} input - 出错字段；点击跳转后用它取邮箱并清掉错误态。
     * @param {string} message - 错误文案。
     */
    #renderFieldError(error, input, message) {
      const text = String(message ?? '');
      error.textContent = '';
      if (!text) return;

      const pattern = /\$\$(.+?)\$\$/g;
      let cursor = 0;
      for (const match of text.matchAll(pattern)) {
        if (match.index > cursor) error.append(text.slice(cursor, match.index));
        error.append(this.#createRegisterLink(match[1], input));
        cursor = match.index + match[0].length;
      }
      if (cursor < text.length) error.append(text.slice(cursor));
    }

    /**
     * 建一个「去注册」按钮：文案来自 settings 里 `$$…$$` 的内容，样式由
     * `.jky-account__error-link` 负责（下划线、光标 pointer）。
     *
     * 点击后先清错误态再切面板——不然从注册返回登录时，这条已经过期的提示还挂着。
     *
     * @param {string} label - 按钮文案。
     * @param {HTMLInputElement} input - 出错字段，用于带值并清错。
     * @returns {HTMLButtonElement} 挂好点击事件的按钮。
     */
    #createRegisterLink(label, input) {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'jky-account__error-link';
      link.textContent = label;
      link.addEventListener('click', () => {
        const email = input.value.trim();
        this.#setFieldError(input, '');
        this.showContent(AccountContents.register);
        this.#fillEmail(email, AccountContents.register);
      });
      return link;
    }

    /** 输入时清除该项的错误态，避免已改正后仍残留报错。 */
    /**
     * 拦掉表单的原生提交。
     *
     * 各面板的输入框现在包在 <form> 里（Chrome 对不在 form 内的密码框会告警
     * "Password field is not contained in a form"），于是多了一条浏览器内建的提交路径：
     * 在只有一个文本输入框的面板上按回车会触发隐式提交，默认动作是把表单 GET 到当前地址，
     * 页面直接刷新、用户填的东西全丢。提交统一走 submit()（按钮都是 type="button"），
     * 所以这里只拦截，不做转发。
     *
     * @param {Event} event - 原生 submit 事件。
     * @returns {void}
     */
    #onFormSubmit = (event) => {
      event.preventDefault();
    };

    #onFieldInput = (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.hasAttribute('aria-invalid')) this.#setFieldError(input, '');
      if (input.name === 'email') this.#syncObtainCodeState();
    };

    /**
     * 复位弹窗内的表单与组件内部状态。
     */
    #resetState() {
      this.showContent(this.defaultContent);
      this.#resetFields();
      this.#resetPasswordToggles();
      this.#resetRegisterCode();
      this.#resetCountdowns();
      this.#resetLoadingState();

      this.#submitting = false;
      this.#codeRequesting = {};
      this.#verifyPayload = { email: '', code: '' };
    }

    /**
     * 清空某个 content 的表单，供切换 content 时清理离开的面板。
     *
     * 除了输入值/错误态，还要复位该面板的密码可见性按钮和「获取验证码」按钮状态：
     * 框都空了，按钮不该还停留在「密码可见」「可以发码」。
     *
     * @param {string} content - 要清空的 content。
     * @returns {void}
     */
    #clearContentFields(content) {
      this.#resetFields(this.refs[`${content}Content`]);
      const scopes = ContentPasswordScopes[content];
      if (scopes) this.#resetPasswordToggles(scopes);
      this.#syncObtainCodeState();
    }

    /**
     * 清空输入值、把勾选状态还原成初始态，并清掉字段上的错误提示。
     * @param {HTMLElement} [root] - 清空范围，默认整个弹窗；传单个面板则只清这个面板。
     */
    #resetFields(root = this.refs.modal) {
      for (const field of root?.querySelectorAll('.jky-account__field input') ?? []) {
        if (!(field instanceof HTMLInputElement)) continue;
        if (field.type === 'checkbox') {
          field.checked = field.defaultChecked;
        } else {
          field.value = '';
        }
        this.#setFieldError(field, '');
      }
    }

    /**
     * 密码输入框恢复密文，同步切换按钮的无障碍状态。
     * @param {Array<string>} [scopes] - 要复位的 PasswordScopes key，默认全部。
     */
    #resetPasswordToggles(scopes = Object.keys(PasswordScopes)) {
      for (const scope of scopes) {
        const { input, toggle } = PasswordScopes[scope];
        const field = this.refs[input];
        if (field instanceof HTMLInputElement) field.type = 'password';
        const button = this.refs[toggle];
        if (!button) continue;
        button.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-label', 'Show password');
      }
    }

    /** 结束所有进行中的验证码倒计时，按钮文案一并还原。 */
    #resetCountdowns() {
      for (const scope of Object.keys(this.#codeTimers)) this.#clearCodeCountdown(scope);
    }

    /**
     * 清掉所有按钮的 loading 态
     */
    #resetLoadingState() {
      for (const content of Object.values(AccountContents)) {
        this.#setLoading(this.#getSubmitButton(content), false);
      }
      for (const { button } of Object.values(CodeScopes)) {
        const element = this.refs[button];
        if (element instanceof HTMLButtonElement) this.#setLoading(element, false);
      }
    }

    /** 关闭后的收尾处理。 */
    #handleClosed() {
      document.removeEventListener('keydown', this.#onKeydown);
      this.refs.modal?.setAttribute('hidden', '');
      this.refs.backdrop?.setAttribute('hidden', '');
      this.#unlockScroll();
      this.classList.remove('active');
    }

    /**
     * ESC 关闭弹窗。
     */
    #onKeydown = (event) => {
      if (event.key !== 'Escape' && event.key !== 'Esc') return;
      if (this.refs.modal?.hasAttribute('hidden')) return;
      this.close();
    };

    #lockScroll() {
      try {
        if (typeof window.jkyUtils?.disablePageScroll === 'function') {
          window.jkyUtils.disablePageScroll();
          return;
        }
      } catch (error) {
        console.warn('jky-account lock scroll error:', error);
      }
      document.body.classList.add('overflow-hidden');
    }

    #unlockScroll() {
      try {
        if (typeof window.jkyUtils?.enablePageScroll === 'function') {
          window.jkyUtils.enablePageScroll();
          return;
        }
      } catch (error) {
        console.warn('jky-account unlock scroll error:', error);
      }
      document.body.classList.remove('overflow-hidden');
    }
  });
}

document.addEventListener('DOMContentLoaded', applyAccountConfigToAll);
document.addEventListener('shopify:section:load', applyAccountConfigToAll);
