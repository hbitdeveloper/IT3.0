/**
 * Jackery Google 一键登录集成封装
 * 包含：自动初始化、静默状态校验、后端同步容错、自动兜底按钮
 */
class GoogleAuthClient {
  constructor(config) {
    this.clientId = config.clientId;
    this.apiBase = config.apiBase || window.pageInfo?.api || 'https://demo-api.myjackery.com';
    this.shopifyShopId = config.shopifyShopId || window.pageInfo?.shopId || '55005249633';
    this.cookieName = config.cookieName || '_jk_user';
    this.cookieIdName = config.cookieIdName || '_jk_id';
    this.lastLoginKey = 'JK_LAST_LOGIN_TIME'; // 用于容错的时间戳

    this.timer = null;
    this.init();
  }

  // --- Cookie 工具方法 ---
  _cookie = {
    set(name, value, exDays = 7) {
      let d = new Date(), host = location.host;
      d.setTime(d.getTime() + (exDays * 24 * 60 * 60 * 1000));
      let expires = `expires=${d.toGMTString()}`;

      if (host.split('.').length === 1) {
        document.cookie = `${name}=${value}; ${expires}; path=/`
      } else {
        if (host.indexOf(".jackery.com") !== -1) {
          let domain = '.jackery.com';
          document.cookie = `${name}=${value}; ${expires}; path=/; domain=${domain}`
        } else {
          let domainParts = host.split('.');
          domainParts.shift();
          let domain = '.' + domainParts.join('.');
          document.cookie = `${name}=${value}; ${expires}; path=/; domain=${domain}`
        }
      }
    },
    get(n) {
      let name = n + "=";
      let ca = document.cookie.split(';');
      for (let i = 0; i < ca.length; i++) {
        let c = ca[i].trim();
        if (c.indexOf(name) === 0) {
          return c.substring(name.length, c.length)
        }
      }
      return ""
    },
    erase(name) {
      this.set(name, "", -1)
    }
  };

  // --- 初始化入口 ---
  init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this._setupGoogle());
    } else {
      this._setupGoogle();
    }
  }

  // --- 设置 Google SDK ---
  _setupGoogle() {
    const checkSDK = () => {
      if (window.google?.accounts?.id) {
        console.log('Google SDK loaded');
        
        // 1. 必须先初始化配置
        window.google.accounts.id.initialize({
          client_id: this.clientId,
          callback: (res) => this.handleGoogleLogin(res),
          itp_support: true,
          auto_select: false,
          cancel_on_tap_outside: false
        });

        // 2. 执行登录态校验
        this.checkLoginState();
        clearTimeout(this.timer);
      } else {
        this.timer = setTimeout(checkSDK, 300);
      }
    };
    checkSDK();
  }

  // --- 检查登录状态 (带延迟容错) ---
  async checkLoginState() {
    const token = this._cookie.get(this.cookieName);
    
    // 如果本地完全没 token，则准备在滚动后触发登录弹窗
    if (!token) {
      this._bindScrollEvent(); // 关键修改：不再直接 showPrompt
      return;
    }

    // 容错逻辑：如果是 15 秒内刚刚登录的，跳过校验
    const lastLoginTime = localStorage.getItem(this.lastLoginKey);
    if (lastLoginTime && (Date.now() - parseInt(lastLoginTime) < 15000)) {
      return;
    }

    try {
      const url = `${this.apiBase}/userapi/v1/user/check`;
      const response = await fetch(url, {
        method: 'GET',
        cache: 'no-cache',
        headers: {
          'Content-Type': 'application/json',
          'jackeryToken': token
        }
      });
      const res = await response.json();

      if (res && res.code == 200) {
        console.log('Login state valid');
      } else {
        // 如果校验失败，先等 2 秒重试一次，确认不是后端缓存同步延迟
        console.warn('Check failed, retrying in 2s...');
        await new Promise(r => setTimeout(r, 2000));
        
        const retryRes = await fetch(url, {
          method: 'GET',
          cache: 'no-cache',
          headers: {
            'Content-Type': 'application/json',
            jackeryToken: token
          }
        }).then(r => r.json());
        if (retryRes && retryRes.code == 200) return;

        // 依然失败，清理并弹窗
        this.clearLocalAuth();
        this._bindScrollEvent();
      }
    } catch (e) {
      console.error('Silent check network error:', e);
    }
  }

  // --- 新增：滚动监听逻辑 ---
  _bindScrollEvent() {
    const handleScroll = () => {
      // 判定条件：滚动距离 > 视口高度 (一屏)
      if (window.scrollY > window.innerHeight) {
        this.showPrompt();
        // 触发后立即销毁监听，防止重复执行
        window.removeEventListener('scroll', handleScroll);
      }
    };

    // 绑定监听
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // 兜底：如果页面本身就很短无法滚动，或者用户停留在底部
    // 可以视情况增加一个定时器，或者直接执行一次检查
    handleScroll(); 
  }

  // --- 显示登录提示 ---
  showPrompt() {
    window.google.accounts.id.prompt((notification) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        console.log('Prompt suppressed:', notification.getNotDisplayedReason() || notification.getSkippedReason());
      }
    });
  }

  // --- 处理登录响应 ---
  async handleGoogleLogin(response) {
    try {
      const url = `${this.apiBase}/userapi/v1/user/login/google?shopifyShopId=${this.shopifyShopId}&return_url=${encodeURIComponent(location.href)}`;
      const payload = { credential: response.credential };
      const params = window.JackeryVisitor ? await window.JackeryVisitor.enrich(url, payload) : payload;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });

      if (!res.ok) throw new Error('Login request failed');
      const result = await res.json();

      if (result.code == 200 && result.data) {
        // 存储 Token 
        this._cookie.set(this.cookieName, result.data.jackery_token);
        // 存储 ID Token
        this._cookie.set(this.cookieIdName, result.data.id_token);
        // 存储登录时间戳
        localStorage.setItem(this.lastLoginKey, Date.now().toString());

        if (result.data.redirect_url) {
          window.location.href = result.data.redirect_url;
        }
      } else {
        console.error('Login failed:', result.message);
      }
    } catch (error) {
      console.error('Auth handler error:', error);
    }
  }

  // --- 清除认证信息 ---
  clearLocalAuth() {
    // 清除 Token
    this._cookie.erase(this.cookieName);
    // 清除 ID Token
    this._cookie.erase(this.cookieIdName);
    // 清除登录时间戳
    localStorage.removeItem(this.lastLoginKey);
  }
}

// 自动初始化逻辑
(function autoInit() {
  const configEl = document.getElementById('google-auth-config');
  if (configEl) {
    const config = {
      clientId: configEl.getAttribute('data-client-id'),
      apiBase: configEl.getAttribute('data-api-base'),
      shopifyShopId: configEl.getAttribute('data-shopify-shop-id')
    };
    window.googleAuth = new GoogleAuthClient(config);
  }
})();
