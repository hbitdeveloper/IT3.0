/**
 * 简单倒计时 Web Component <simple-countdown>
 *
 * 用法（在 snippet 中）：
 *   <simple-countdown end-timestamp="1793663999" server-timestamp="1793000000" class="...">
 *     <p>Ends in <span data-countdown-text>09:11:08:36</span></p>
 *   </simple-countdown>
 *
 * 特性：
 *  - 同一页面可多次引用：每个实例用各自的时间戳计时，互不影响
 *  - 时间基准直接复用服务端（Liquid）算好的时间戳，不再自行解析时间字符串，
 *    因此 JS 首帧与 SSR 文案完全一致，不会出现「先显示一个值、之后又跳成另一个值」
 *  - 自管理生命周期：connectedCallback 启动计时，disconnectedCallback 清理定时器，
 *    元素被移出后重新插入（如轮播重排）会自动恢复计时
 *  - 仅当文案变化时才写 DOM，减少无谓重绘
 *  - 倒计时结束后从 DOM 移除自身
 */
(function () {
  // 已注册则跳过，防止重复 define 抛错
  if (window.customElements && window.customElements.get('simple-countdown')) return;

  var SECOND = 1000;
  var MINUTE = 60 * SECOND;
  var HOUR = 60 * MINUTE;
  var DAY = 24 * HOUR;

  // 不足两位左侧补零（如 5 -> "05"）
  function pad(num) {
    return String(num).padStart(2, '0');
  }

  // 将剩余毫秒拼成 "DD:HH:MM:SS"，最小单位为秒
  function formatRemain(remain) {
    return [
      Math.floor(remain / DAY),
      Math.floor((remain % DAY) / HOUR),
      Math.floor((remain % HOUR) / MINUTE),
      Math.floor((remain % MINUTE) / SECOND)
    ].map(pad).join(':');
  }

  // 读取服务端（Liquid）输出的秒级时间戳，缺失或非法时返回 0
  function readTimestamp(el, name) {
    var value = parseInt(el.getAttribute(name), 10);
    return value > 0 ? value : 0;
  }

  var SimpleCountdown = class extends HTMLElement {
    // 元素插入 DOM（或升级）时触发
    connectedCallback() {
      // 元素被移出后重新插入时定时器已被清理，此处只恢复计时，不重新取基准
      if (this._inited) {
        if (!this._timer) this._start();
        return;
      }

      // 时间基准一律取自服务端渲染的时间戳：
      // Liquid 已按店铺时区算好窗口与首帧文案，JS 再按浏览器时区解析一遍会得到另一个结果
      var serverAt = readTimestamp(this, 'server-timestamp');
      var endAt = readTimestamp(this, 'end-timestamp');
      if (!serverAt || !endAt) return; // 缺少服务端基准则不启动计时

      this._inited = true;
      this._serverAt = serverAt * SECOND; // 服务端基准时间（毫秒）
      this._endAt = endAt * SECOND;       // 结束时间（毫秒）
      this._localAt = Date.now();         // 取基准时的本地时钟，用于后续算流逝毫秒

      // 缓存文案节点，避免每秒 querySelector
      this._textEl = this.querySelector('[data-countdown-text]');
      this._timer = null;

      this._start();
    }

    // 启动计时：先渲染一帧，再每秒刷新
    _start() {
      this._tick();
      var self = this;
      // 用闭包保留 this，避免 setInterval 回调里 this 丢失导致 _tick is not a function
      this._timer = setInterval(function () { self._tick(); }, SECOND);
    }

    // 元素从 DOM 移除时清理定时器，避免内存泄漏
    disconnectedCallback() {
      if (this._timer) clearInterval(this._timer);
      this._timer = null;
    }

    // 每帧计算剩余时间
    _tick() {
      // 当前时间 = 服务端基准时间 + 真实流逝的本地毫秒
      // 本地时钟只用于计算「流逝多久」，不作绝对基准，避免用户改系统时间导致偏差
      var now = this._serverAt + (Date.now() - this._localAt);
      this._render(this._endAt - now);
    }

    // 根据剩余毫秒更新文案
    _render(remain) {
      if (remain <= 0) {
        // 已结束：停止计时并移除自身（disconnectedCallback 兜底清理定时器）
        if (this._timer) clearInterval(this._timer);
        this._timer = null;
        if (this.parentNode) this.parentNode.removeChild(this);
        return;
      }

      var text = formatRemain(remain);
      // 仅当文案变化时才写 DOM，避免无谓的重绘
      if (this._textEl && this._textEl._text !== text) {
        this._textEl._text = text;
        this._textEl.textContent = text;
      }
    }
  };

  // 注册自定义元素（同步执行；DOM 中已存在的 <simple-countdown> 会被自动升级并触发 connectedCallback）
  window.customElements.define('simple-countdown', SimpleCountdown);
})();
