/**
 * V-倒计时 Web Component <v-count-down>
 *
 * 用法（在 liquid 中）：
 *   <v-count-down end-time="2026/12/31 23:59:59" class="...">
 *     <div class="countdown-item"><span class="countdown-number" data-index="0">00</span>...</div>
 *     ...（每个 .countdown-item 内含 .countdown-number[data-index]，index: 0=天 1=时 2=分 3=秒）
 *   </v-count-down>
 *
 * 特性：
 *  - 自管理生命周期：connectedCallback 启动计时，disconnectedCallback 自动清理，天然防重复初始化
 *  - 时间基准优先用服务器时间（window.JKY_getServerTime），仅初始化时请求一次，避免每秒打接口
 *  - 之后用「本地时钟流逝毫秒」增量推算当前服务器时间，不依赖本地绝对时间，避免用户改时钟导致偏差
 *  - 仅当数字变化时才写 DOM，减少无谓重绘
 *  - 结束或异常时从 DOM 中移除自身（disconnectedCallback 自动清理定时器）
 */
(function () {
  // 已注册则跳过，防止重复 define 抛错
  if (window.customElements && window.customElements.get('v-count-down')) return;

  var SECOND = 1000;
  var MINUTE = 60 * SECOND;
  var HOUR = 60 * MINUTE;
  var DAY = 24 * HOUR;

  // 将剩余毫秒拆分为 [天, 时, 分, 秒]
  function getTimeParts(remain) {
    return [
      Math.floor(remain / DAY),
      Math.floor((remain % DAY) / HOUR),
      Math.floor((remain % HOUR) / MINUTE),
      Math.floor((remain % MINUTE) / SECOND)
    ];
  }

  // 不足两位左侧补零（如 5 -> "05"）
  function pad(num) {
    return String(num).padStart(2, '0');
  }

  // 将结束时间字符串解析为毫秒时间戳；兼容 Safari 不支持 "YYYY/MM/DD hh:mm:ss"，先转成 ISO 形式
  function parseEnd(str) {
    return new Date(str.replace(/\//g, '-').replace(' ', 'T')).getTime();
  }

  // 获取服务器当前时间（毫秒）。只在初始化时调用一次，之后用本地时钟增量推算
  // 接口返回：{ code, data: { time: 毫秒时间戳, datetime: "YYYY/MM/DD hh:mm:ss" }, ... }
  function getServerNow() {
    // 从接口响应里提取时间戳：优先用毫秒 time，其次用 datetime 字符串
    function resolve(res) {
      var d = res && res.data;
      if (d && d.datetime) return new Date(d.datetime.replace(/\//g, '-').replace(' ', 'T')).getTime();
      return Date.now(); // 兜底
    }

    // 优先复用全局实现，并兼容「返回 Promise」或「返回同步对象」两种情况
    var raw;
    if (typeof window.JKY_getServerTime === 'function') {
      try {
        raw = window.JKY_getServerTime();
      } catch (e) {
        raw = null; // 异常时回落到 fetch
      }
    }
    if (raw && typeof raw.then === 'function') {
      return raw.then(resolve).catch(function () { return Date.now(); });
    }
    if (raw) {
      return Promise.resolve(resolve(raw));
    }

    // 全局实现不存在时，自行请求兜底（结果缓存由调用方保证只触发一次）
    return fetch('/osconsumerapi/v1/com/get-server-time')
      .then(function (r) { return r.json(); })
      .then(resolve)
      .catch(function () { return Date.now(); });
  }

  var VCountDown = class extends HTMLElement {
    // 元素插入 DOM（或升级）时触发：仅初始化一次
    connectedCallback() {
      if (this._inited) return; // 防止重复初始化（如元素被移动）
      this._inited = true;

      var endTime = parseEnd(this.getAttribute('end-time') || '');
      if (isNaN(endTime)) {
        this.classList.add('hidden'); // 无有效结束时间则直接隐藏
        return;
      }

      this._endTime = endTime;

      // 缓存数字节点与下标，避免每帧 querySelector / parseInt
      this._cells = [];
      this.querySelectorAll('.countdown-item .countdown-number').forEach(function (el) {
        this._cells.push({ el: el, idx: parseInt(el.dataset.index, 10) });
      }, this);
      this._timer = null;

      // 仅取一次服务器时间作基准，之后用本地时钟增量推算（避免每秒请求）
      var self = this;
      getServerNow().then(function (serverNow) {
        self._serverNow = serverNow; // 服务器基准时间
        self._localAt = Date.now();  // 取基准时的本地时钟，用于后续算流逝毫秒
        self._start();
      }).catch(function () {
        // 异常兜底：用本地时间（仍只取一次），展示但精度依赖用户时钟
        self._serverNow = Date.now();
        self._localAt = Date.now();
        self._start();
      });
    }

    // 启动计时：先渲染一帧，再每秒刷新
    _start() {
      this._tick();
      var self = this;
      // 用闭包保留 this，避免 setInterval 回调里 this 丢失导致 _render is not a function
      this._timer = setInterval(function () { self._tick(); }, SECOND);
    }

    // 元素从 DOM 移除时清理定时器，避免内存泄漏
    disconnectedCallback() {
      if (this._timer) clearInterval(this._timer);
      this._timer = null;
    }

    // 每帧计算剩余时间
    _tick() {
      // 当前服务器时间 = 基准服务器时间 + 真实流逝的本地毫秒
      // 本地时钟只用于计算「流逝多久」，不作绝对基准，避免用户改系统时间导致偏差
      var now = this._serverNow + (Date.now() - this._localAt);
      this._render(this._endTime - now);
    }

    // 根据剩余毫秒更新可见性与数字
    _render(remain) {
      if (remain <= 0) {
        // 已结束：停止计时并从 DOM 中移除该组件（disconnectedCallback 兜底清理定时器）
        if (this._timer) clearInterval(this._timer);
        this._timer = null;
        if (this.parentNode) this.parentNode.removeChild(this);
        return;
      }
      this.classList.remove('hidden'); // 进行中：显示

      var parts = getTimeParts(remain);
      // 仅当数字变化时才写 DOM，避免无谓的重绘
      for (var i = 0; i < this._cells.length; i++) {
        var cell = this._cells[i];
        var val = pad(parts[cell.idx] || 0);
        if (cell.el._val !== val) {
          cell.el._val = val;
          cell.el.textContent = val;
        }
      }
    }
  };

  // 注册自定义元素（同步执行；DOM 中已存在的 <v-count-down> 会被自动升级并触发 connectedCallback）
  window.customElements.define('v-count-down', VCountDown);
})();
