/**
 * V5-PDP 多行条目列表（v5-app-pdp-multi-row）
 *
 * 交互：
 *   1. 点击「右侧圆底加号」所在行（类型 = 弹窗）→ 打开 jds-dialog，内容为该行配置的富文本
 *   2. 点击「右侧箭头」所在行（类型 = 链接）→ 走 <a> 原生跳转，脚本不拦截
 *   3. 点击「查看全部（view more）」行 → 展开被折叠的行 / 再点收起
 *
 * 折叠态由 root 的 .is-collapsed 类驱动，具体收起哪几行交由 CSS 媒体查询决定
 * （PC 收起 [data-v5-mr-over-pc]，MB 收起 [data-v5-mr-over-mb]），
 * 这样断点切换时不需要 JS 重新计算。
 *
 * 展开 / 收起动画：折叠行用 max-height 过渡（max-height 无法过渡到 auto），
 * 因此脚本把每行的内容高度写进 --v5-mr-row-h 供 CSS 使用。
 * scrollHeight 不受 max-height 裁剪影响，折叠态下也能测。
 *
 * ⚠ 高度必须在「展开态的样式」下量：折叠态但凡有任何规则让行变矮（例如把 .row 的
 *   padding 归零），量到的值就会小 10~20px，展开后行会被 max-height 横切。
 *   所以除了样式侧不放这种规则，展开时也会在过渡开始前同步重测一次。
 *
 * 弹窗：整块复用一个 <jds-dialog>（@jackery/design-system）。
 * 每行的富文本存在行内的 <template data-v5-mr-popup> 中，点击时克隆进弹窗体，
 * 并把该行的弹窗标题（`row_N_popup_title`，未配置时为该行文案）写入 caption。
 * 这样富文本里的图片在弹窗打开前不会被加载。
 *
 * 数据来源：theme/snippets/v5-app-pdp-multi-row.liquid
 *
 * 类型 = Paidy 分期（paidy）的行：服务端直接渲染主题既有的
 * ._paidy-promotional-messaging 占位节点，这里负责两件兜底的事：
 *   1. 插件内容是异步注入的，高度会变 → 用 ResizeObserver 回写 --v5-mr-row-h，
 *      否则这类被折叠的行展开时会被 max-height 裁切。
 *   2. 换 variant 的**金额同步**不在这里做：主题自带的 theme/assets/poidy.js 已经监听了
 *      variantChangeEvent（更新占位节点的 data-amount → _paidy('pm:refresh')）。
 *      本块也监听同一个事件，但**只做显隐重判**，一个字都不写金额（格式还不一样，
 *      两边都写会互相覆盖）。见 onVariantChange。
 *      ⚠ poidy.js 只取页面「第一个」 ._paidy-promotional-messaging，且要求页面存在
 *      <variant-fields>；本块有多个 Paidy 行时，第二行起不在它的覆盖范围内。
 *   3. 该行配了左侧图标时（行上带 data-v5-mr-paidy-hide-logo），把插件自带的 Logo
 *      隐藏掉。Logo 带内联 style="display:inline-block !important" —— 按 CSS 层叠规则，
 *      内联 !important 排在样式表 !important 之前，display 这条属性用 CSS 改不动，
 *      只能直接改写元素 style 属性里的同名声明。
 *      注意只隐藏「品牌 Logo」：插件还会在宣传语后面挂一个
 *      <a class="_paidy-promotional-messaging-upsell-button-clickable">（info 图标），
 *      那是可点击的功能按钮，必须保留，见 V5_MR_PAIDY_LOGO_EXCLUDE。
 *   4. 金额未达分期门槛时插件根本不注入内容（或者只把内容藏起来），占位节点会一直空着 ——
 *      而主题给它挂了 min-h-5 / lg:min-h-6，于是留出一条空白「空行」。
 *      脚本等一个渲染窗口后把「肉眼什么都没有」的行整行收掉（连同它上面那条分隔线），
 *      再按剩余行重排折叠与 view more，见 watchPaidyRows / relayoutRows。
 *      ⚠ 判空必须看**渲染结果**而不是 DOM：插件不显示内容时不一定清空 DOM ——
 *        它可能把内容 display:none / visibility:hidden 掉，也可能留个占高的空壳。
 *        见 isPaidyWidgetEmpty。
 *      ⚠ 收起用的是「高度归零 + visibility:hidden」而不是 display:none：
 *        后者会让插件量到的宽度变成 0，等这一行被放回来时样式是错乱的（真站上出现过）。
 *      ⚠ 折叠态的行（max-height:0 + visibility:hidden）插件本来就会跳过，
 *        这种行不能判空，要等展开后再判 —— 见 isPaidyItemVisible。
 *   5. 插件的内容变化才是显隐的真值来源 → 用 MutationObserver 盯住占位节点，
 *      接住「内容晚到」与「内容被清空」两个方向，见 observePaidyContent。
 *      收起前要等插件彻底安静下来（它一次重渲染是「先清空、后写入」），见 scheduleEmptyConfirm；
 *      被误收的行内容到了要放回来，见 restorePaidyRows。
 *      换 variant 时还要主动重判一次（见 onVariantChange）—— 收起的行是隐藏态，
 *      插件扫不到它，光靠 poidy.js 的 pm:refresh 是恢复不了的。
 */

/**
 * 判定「Paidy 自带 Logo」的选择器，与样式区那条 CSS 规则保持一致。
 * 插件把 Logo 渲染成图片，所以默认就认插件里的图片类元素；
 * 若插件把宣传语也渲染成了 img / svg，把这两个常量收窄即可（例如改成
 * '[class*="logo" i]'），不要反过来扩大 —— 那可能把装着文案的容器一起隐藏掉。
 */
const V5_MR_PAIDY_LOGO_MEDIA = 'img, svg, picture'
/** 插件里一张图都没有时（Logo 可能是背景图 / 图标字体），退化为按 logo 特征找容器 */
const V5_MR_PAIDY_LOGO_FALLBACK = '[class*="logo" i], [src*="logo" i], [alt*="logo" i]'
/**
 * 不参与隐藏的「功能图标」容器。
 * 插件会在宣传语后面挂一个「了解更多」按钮：
 *   <a class="_paidy-promotional-messaging-upsell-button-clickable"><img src=".../info_v3.svg"></a>
 * 它同样是 img，但它是可点击的功能图标而不是品牌 Logo，必须保留。
 * 覆盖 a / button / role=button 三种写法，外加 paidy 自己的 upsell class。
 */
const V5_MR_PAIDY_LOGO_EXCLUDE = 'a, button, [role="button"], [class*="upsell" i]'

/**
 * 判定「Paidy 插件确实没有内容」的等待参数。
 *
 * 插件按金额门槛决定要不要出内容：未达门槛时占位节点会**一直是空的**，
 * 而它同时也是异步注入的 —— 刚挂载时一样是空的。两者只能靠时间窗区分，
 * 所以这里等「SDK 就绪」之后再给插件一个渲染窗口，超时即认定为无内容。
 * 窗口不宜再放大：期间用户看到的就是那条空白行。
 */
const V5_MR_PAIDY_TICK = 250
/** SDK 就绪后给插件的渲染窗口 */
const V5_MR_PAIDY_RENDER_GRACE = 900
/** 从挂载起的总上限（SDK 迟迟不出现时也要给出结论，避免空行一直挂着） */
const V5_MR_PAIDY_MAX_WAIT = 2600
/** 观察到插件动了之后的静默期：等它一次重渲染写完再判，避免中途下结论 */
const V5_MR_PAIDY_SETTLE = 200
/**
 * 判定「内容没了」要的静默期，比 SETTLE 更长。
 * 插件一次重渲染常常是「先清空、再写入」，中间那段真空不能被当成「未达门槛」——
 * 一旦据此把行收起来，用户会看到这一行闪一下。这里要求插件彻底安静下来才认。
 */
const V5_MR_PAIDY_EMPTY_CONFIRM = 350
/** 插件注入了内容时一定会带上的东西：图片 / iframe / 文案 */
const V5_MR_PAIDY_MEDIA = 'img, svg, iframe, picture, video, canvas, object, embed'

/**
 * 元素是否「真的渲染出来了」：有盒，且自身/继承来的 display、visibility 都正常。
 *
 * 两个维度都要看，因为它们的失效方式不同：
 *   · 祖先 display:none —— 子元素自己的 computed display 不受影响（还是它自己的值），
 *     但整棵子树没有盒，getBoundingClientRect 全是 0；
 *   · 祖先 visibility:hidden —— visibility 会被继承，子元素的 computed visibility
 *     就是 hidden（除非它自己显式写回 visible，那种情况它确实是可见的）。
 * 只量尺寸、或只看 display 都会漏掉一半形态。
 *
 * @param {Element} el
 * @returns {boolean}
 */
function isV5MrRendered(el) {
  const rect = el.getBoundingClientRect()
  if (rect.width <= 1 || rect.height <= 1) return false
  const cs = getComputedStyle(el)
  return cs.display !== 'none' && cs.visibility === 'visible'
}

/** 元素**自己的**直接文本节点里有没有非空白文案（不含后代元素里的） */
function hasV5MrOwnText(el) {
  return Array.prototype.some.call(
    el.childNodes,
    (node) => node.nodeType === 3 && node.nodeValue.trim() !== ''
  )
}

if (!customElements.get('v5-app-pdp-multi-row')) {
  customElements.define(
    'v5-app-pdp-multi-row',
    class V5AppPdpMultiRow extends HTMLElement {
      constructor() {
        super()

        this.resizeTimer = 0
        this.rowHeightObserver = null
        this.paidyTimer = 0
        this.paidyJudgeTimer = 0
        this.paidyLogoObserver = null
        this.paidyContentObserver = null
        this.paidyContentTimer = 0
        this.paidyEmptyTimer = 0
        this.onClick = this.onClick.bind(this)
        this.onResize = this.onResize.bind(this)
        this.onVariantChange = this.onVariantChange.bind(this)
      }

      connectedCallback() {
        this.addEventListener('click', this.onClick)
        const installmentVariants = this.querySelector('[data-v5-mr-installment-variants]')
        this.installmentVariants = installmentVariants ? JSON.parse(installmentVariants.content.textContent || 'null') || [] : []

        // 与服务端渲染的折叠态对齐（文案 / aria-expanded）
        this.setCollapsed(this.classList.contains('is-collapsed'), { silent: true })

        // 写入折叠行的内容高度，供 max-height 过渡使用
        this.syncRowHeights()
        this.observePaidyRows()
        this.hidePaidyLogo()
        this.observePaidyLogo()
        // 插件的内容变化才是显隐的真值来源 —— 晚到的渲染、被清空的内容都要接住
        this.observePaidyContent()
        this.ensurePaidyRendered()
        // 未达分期门槛时插件不注入内容 → 判定为空并整行收起，避免留一条空白
        this.watchPaidyRows()
        window.addEventListener('resize', this.onResize)
        // ⚠ 派发方是 document.dispatchEvent(new CustomEvent('variantChangeEvent', {detail}))，
        //   没有 bubbles —— 监听 window 是收不到的，必须挂 document
        document.addEventListener('variantChangeEvent', this.onVariantChange)
        // 字体加载完成后换行可能变化，高度需要重测
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => this.syncRowHeights()).catch(() => {})
        }
      }

      disconnectedCallback() {
        this.removeEventListener('click', this.onClick)
        window.removeEventListener('resize', this.onResize)
        document.removeEventListener('variantChangeEvent', this.onVariantChange)
        window.clearTimeout(this.resizeTimer)
        window.clearTimeout(this.paidyTimer)
        this.paidyTimer = 0
        window.clearTimeout(this.paidyContentTimer)
        this.paidyContentTimer = 0
        window.clearTimeout(this.paidyEmptyTimer)
        this.paidyEmptyTimer = 0
        if (this.paidyContentObserver) {
          this.paidyContentObserver.disconnect()
          this.paidyContentObserver = null
        }
        window.clearInterval(this.paidyJudgeTimer)
        this.paidyJudgeTimer = 0
        if (this.rowHeightObserver) {
          this.rowHeightObserver.disconnect()
          this.rowHeightObserver = null
        }
        if (this.paidyLogoObserver) {
          this.paidyLogoObserver.disconnect()
          this.paidyLogoObserver = null
        }
      }

      onResize() {
        window.clearTimeout(this.resizeTimer)
        this.resizeTimer = window.setTimeout(() => this.syncRowHeights(), 150)
      }

      /** 参与折叠的行（两端断点的并集） */
      get collapsibleItems() {
        return this.querySelectorAll('[data-v5-mr-over-pc], [data-v5-mr-over-mb]')
      }

      /** 类型 = Paidy 分期的插件容器 */
      get paidyItems() {
        return this.querySelectorAll('[data-v5-mr-paidy]')
      }

      /** Paidy 官方占位节点 */
      get paidyWidgets() {
        return this.querySelectorAll('[data-v5-mr-paidy] ._paidy-promotional-messaging')
      }

      /**
       * 把每个折叠行的内容高度写入 --v5-mr-row-h。
       * 多留 1px：scrollHeight 取整可能比实际高度小，会裁掉最后一行的下沿。
       * 只在高度变化时写入：省掉无意义的重排，也避免与 ResizeObserver 互相触发。
       */
      syncRowHeights() {
        if (!this.isConnected) return
        this.collapsibleItems.forEach((el) => {
          const height = el.scrollHeight
          if (height <= 0) return
          const next = `${height + 1}px`
          if (el.style.getPropertyValue('--v5-mr-row-h') !== next) {
            el.style.setProperty('--v5-mr-row-h', next)
          }
        })
      }

      /**
       * Paidy 插件的内容由外部脚本异步注入，行高会在渲染后才确定。
       * 监听插件容器的尺寸变化并重测折叠行高度，避免折叠行展开时被 max-height 裁切。
       */
      observePaidyRows() {
        if (this.rowHeightObserver || typeof ResizeObserver === 'undefined') return
        const items = this.paidyItems
        if (!items.length) return

        this.rowHeightObserver = new ResizeObserver(() => this.syncRowHeights())
        items.forEach((el) => this.rowHeightObserver.observe(el))
      }

      /**
       * 盯住占位节点的内容 —— 插件什么时候渲染、什么时候清空，这里都能看见。
       *
       * 这是显隐的真值来源，也是判定时机兜不住的两种情况的安全网：
       *   · 插件比渲染窗口还慢 —— 判定已经把它当「未达门槛」收起来了，内容才姗姗来迟；
       *   · 换到未达门槛的变体 —— 插件把内容清空，但不会通知任何人。
       * 只监听 childList / characterData：本块不写占位节点的内容，不会自触发。
       */
      observePaidyContent() {
        if (this.paidyContentObserver || typeof MutationObserver === 'undefined') return
        const widgets = this.paidyWidgets
        if (!widgets.length) return

        this.paidyContentObserver = new MutationObserver(() => this.schedulePaidyContentCheck())
        Array.prototype.forEach.call(widgets, (el) =>
          this.paidyContentObserver.observe(el, {
            childList: true,
            subtree: true,
            characterData: true,
          })
        )
      }

      /** 插件动过之后延迟一小会儿再判，等它一次重渲染写完 */
      schedulePaidyContentCheck() {
        // 插件还在动 —— 把「判定为空」的确认计时重置掉。
        // 它一次重渲染往往是「先清空、后写入」，中间那段真空不能当成结论，
        // 否则行会先被收起来、内容到了又放出来，用户看到闪一下。
        window.clearTimeout(this.paidyEmptyTimer)
        this.paidyEmptyTimer = 0

        if (this.paidyContentTimer) return
        this.paidyContentTimer = window.setTimeout(() => {
          this.paidyContentTimer = 0
          if (!this.isConnected) return

          // ① 内容后到了 → 之前「判空收起」是错的（插件当时还没渲染完），放出来
          this.restorePaidyRows()

          // ② 内容没了 → 再等一个静默期确认。插件随后又渲染出来的话，
          //    observer 会再响一次并把计时重置，上面 ① 也会把它放回来。
          this.scheduleEmptyConfirm()
        }, V5_MR_PAIDY_SETTLE)
      }

      /** 「判定为空并收起」前的静默确认：插件不动了才认。见 schedulePaidyContentCheck */
      scheduleEmptyConfirm() {
        window.clearTimeout(this.paidyEmptyTimer)
        this.paidyEmptyTimer = window.setTimeout(() => {
          this.paidyEmptyTimer = 0
          if (!this.isConnected) return
          this.hideEmptyPaidyRows()
        }, V5_MR_PAIDY_EMPTY_CONFIRM)
      }

      /**
       * 把「判定为空」的行放回来 —— 插件的内容后来才到，之前的判定是早下的结论。
       *
       * ⚠ 这里刻意**不再补一次 pm:refresh**：刚放出来的行，其内容往往正是插件
       *   刚刚写好的，再让插件重渲染一次反而可能把内容清掉重来（多一次闪烁）。
       *   真正需要「按可见状态重渲染」的是换 variant 那条路径 —— 那一条在
       *   onVariantChange 里放出行之后再刷新。
       *
       * @returns {boolean} 是否真的放回了至少一行
       */
      restorePaidyRows() {
        let restored = false
        this.paidyRowItems.forEach(({ item, widget }) => {
          if (!item.hasAttribute('data-v5-mr-paidy-empty')) return
          if (!widget || this.isPaidyWidgetEmpty(widget)) return
          item.removeAttribute('data-v5-mr-paidy-empty')
          restored = true
        })
        if (!restored) return false

        this.relayoutRows()
        // 插件写内容是异步的、高度可能还在变：relayoutRows 里已经量过一次，这里兜住晚写的那部分
        window.setTimeout(() => this.syncRowHeights(), V5_MR_PAIDY_SETTLE)
        return true
      }

      /** 需要隐藏插件自带 Logo 的 Paidy 容器（该行配了左侧图标） */
      get paidyLogoMounts() {
        return this.querySelectorAll('[data-v5-mr-paidy-hide-logo]')
      }

      /**
       * 隐藏 Paidy 插件自带的 Logo。
       *
       * Logo 带内联 style="display:inline-block !important"。按 CSS 层叠规则，
       * 「元素附加样式（style 属性）」这一项的优先级高于选择器特异性，
       * 所以内联 !important 压得过样式表的 !important —— display 这条属性用 CSS 改不动。
       * 这里直接改写该元素 style 属性里的同名声明（同优先级、写在后面者生效）。
       */
      /**
       * 是否是需要隐藏的「品牌 Logo」。
       * 排除可交互元素里的图标 —— 那是「了解更多」等功能按钮，不是 Logo。
       * @param {Element} el
       * @returns {boolean}
       */
      isPaidyLogo(el) {
        if (typeof el.closest === 'function' && el.closest(V5_MR_PAIDY_LOGO_EXCLUDE)) return false
        return true
      }

      hidePaidyLogo() {
        if (!this.isConnected) return

        this.paidyLogoMounts.forEach((mount) => {
          let nodes = Array.prototype.slice
            .call(mount.querySelectorAll(V5_MR_PAIDY_LOGO_MEDIA))
            .filter((el) => this.isPaidyLogo(el))
          // 一张图都没有（Logo 可能是背景图 / 图标字体）→ 退化为按 logo 特征找容器，
          // 且只认「里面没有文案」的容器，避免把插件的宣传语一起隐藏。
          if (!nodes.length) {
            nodes = Array.prototype.slice
              .call(mount.querySelectorAll(V5_MR_PAIDY_LOGO_FALLBACK))
              .filter((el) => !el.textContent.trim() && this.isPaidyLogo(el))
          }

          nodes.forEach((el) => {
            // 打过标的不再处理：避免重复写样式，也避免和下面的 observer 互相触发
            if (el.getAttribute('data-v5-mr-paidy-logo') === '1') return
            el.style.setProperty('display', 'none', 'important')
            el.setAttribute('data-v5-mr-paidy-logo', '1')
          })

          // 自愈：以前被误判成 Logo 打过标的（如「了解更多」的 info 图标），
          // 现在按新判定不属于 Logo，要把当时写进去的 display:none 撤掉。
          Array.prototype.slice
            .call(mount.querySelectorAll('[data-v5-mr-paidy-logo="1"]'))
            .filter((el) => !this.isPaidyLogo(el))
            .forEach((el) => {
              el.style.removeProperty('display')
              el.removeAttribute('data-v5-mr-paidy-logo')
            })
        })
      }

      /**
       * 插件内容是异步注入的、也可能被重渲染（换 variant / pm:refresh），
       * 新增节点后要补一次隐藏。只监听 childList，不监听 attributes ——
       * hidePaidyLogo 自己写的是属性，监听了会自触发。
       */
      observePaidyLogo() {
        if (this.paidyLogoObserver || typeof MutationObserver === 'undefined') return
        const mounts = this.paidyLogoMounts
        if (!mounts.length) return

        this.paidyLogoObserver = new MutationObserver(() => this.hidePaidyLogo())
        mounts.forEach((el) => this.paidyLogoObserver.observe(el, { childList: true, subtree: true }))
      }

      /**
       * 兜底：确认 Paidy 插件真的把内容渲染出来了，没有就再触发一次。
       *
       * 三种常见的「占位节点在、内容为空」场景：
       *   1. 插件 SDK（widget.paidy.com）比本块更晚就绪 —— 它扫一遍 DOM 时我们的行还没到，
       *      或者反过来它已经扫完了本块才被插入 / 被展开；
       *   2. 行初始处于折叠态（max-height:0 + visibility:hidden），SDK 会跳过不可见节点；
       *   3. 属性里写了它解析不了的值（例如 data-font-size 写成 CSS 变量）导致整块静默失败。
       *
       * 这里不假设 SDK 一定已经就绪，先判定是否需要渲染，再等待 window._paidy 出现后
       * 调 pm:refresh 让插件重新扫描。
       */
      ensurePaidyRendered() {
        const widgets = this.paidyWidgets
        if (!widgets.length) return

        const isEmpty = Array.prototype.some.call(widgets, (widget) => widget.childNodes.length === 0)
        if (!isEmpty) return

        if (typeof window._paidy === 'function') {
          window._paidy('pm:refresh')
          return
        }

        // SDK 还没挂载：轮询等它出现（最多约 10s），避免在不存在 Paidy 的页面空转太久
        if (this.paidyTimer) return
        let waited = 0
        const tick = 400
        this.paidyTimer = window.setInterval(() => {
          if (!this.isConnected) {
            window.clearInterval(this.paidyTimer)
            this.paidyTimer = 0
            return
          }
          waited += tick
          if (typeof window._paidy === 'function') {
            window._paidy('pm:refresh')
            window.clearInterval(this.paidyTimer)
            this.paidyTimer = 0
            return
          }
          if (waited >= 10000) {
            window.clearInterval(this.paidyTimer)
            this.paidyTimer = 0
          }
        }, tick)
      }

      /**
       * 占位节点内容的指纹：插件每重渲染一次它就会变。
       * 变体切换后插件是异步重渲染的，靠它区分「插件已经响应」与「还是旧变体的残留」。
       */
      paidyWidgetSignature() {
        const widgets = this.paidyWidgets
        if (!widgets.length) return ''
        return Array.prototype.map
          .call(widgets, (widget) => {
            const text = widget.textContent || ''
            return widget.childNodes.length + '/' + text.trim().length + '/' +
              widget.querySelectorAll('*').length
          })
          .join('|')
      }

      /** 类型 = Paidy 分期的行（item 与其插件占位节点） */
      get paidyRowItems() {
        return Array.prototype.slice
          .call(this.querySelectorAll('[data-v5-mr-paidy-item]'))
          .map((item) => ({ item, widget: item.querySelector('._paidy-promotional-messaging') }))
      }

      /**
       * 插件占位节点是否「肉眼什么都没有」。
       *
       * 判断依据必须是**渲染结果**，不是 DOM 里有没有东西 —— 这是真站上踩过的坑：
       * 金额跌破门槛后分期看不见了，但行没被收起，页面上留了一条空白。
       * 原因就是插件不显示内容时并不清空 DOM：它把内容 display:none /
       * visibility:hidden 掉（文案、图片都还挂在树上），也可能只留下一个占高的空壳。
       * 早先的实现靠「有没有文本 / 有没有图片」判断，这几种形态全都会被判成「有内容」。
       *
       * 所以这里只认「真的渲染出来」的东西：可见，且满足其一 ——
       *   · 自带非空白文案（文本节点，含插件直接塞的裸文案）
       *   · 本身就是媒体元素（图片 / iframe / svg …）
       *   · 用背景图承载内容（Logo 常这么画）
       * 一个只有盒子、没有任何文字与图像的容器不算内容 —— 那正是「空行」的样子。
       *
       * ⚠ 不能用占位节点自身的高度：主题给它挂了 min-h-5 / lg:min-h-6，空着也有 20 / 24px。
       * ⚠ 折叠态的行（max-height:0 + visibility:hidden）里的一切都测不到「可见」，
       *   所以调用方必须先用 isPaidyItemVisible 挡掉折叠的行，别在这里判空。
       * @param {Element} widget
       * @returns {boolean}
       */
      isPaidyWidgetEmpty(widget) {
        if (!widget) return true

        // 插件直接往占位节点里塞一段裸文案（没有子元素）也得算内容
        if (isV5MrRendered(widget) && hasV5MrOwnText(widget)) return false

        return !Array.prototype.some.call(widget.querySelectorAll('*'), (el) => {
          if (!isV5MrRendered(el)) return false
          if (el.matches(V5_MR_PAIDY_MEDIA)) return true
          if (hasV5MrOwnText(el)) return true
          const cs = getComputedStyle(el)
          return !!cs.backgroundImage && cs.backgroundImage !== 'none'
        })
      }

      /**
       * 该行此刻是否真的可见。
       * 折叠态的行是 max-height:0 + visibility:hidden，插件 SDK 会跳过这类节点，
       * 所以「此刻为空」不能说明金额未达门槛 —— 这种行要等展开后再判。
       * @param {Element} item
       * @returns {boolean}
       */
      isPaidyItemVisible(item) {
        if (!item.isConnected || !item.getClientRects().length) return false
        const cs = getComputedStyle(item)
        if (cs.display === 'none' || cs.visibility === 'hidden') return false
        // max-height 为 none 时 parseFloat → NaN，用 !== 0 判定可同时放行
        return parseFloat(cs.maxHeight) !== 0
      }

      /**
       * 守着 Paidy 行，等插件表态：要么渲染出内容，要么认定它不会渲染（金额未达门槛）。
       *
       * 计时从「SDK 就绪」开始算（此时 ensurePaidyRendered 已触发过 refresh），
       * 最多等到 V5_MR_PAIDY_MAX_WAIT —— 期间只要等待中的行都渲染出来就立刻收工。
       *
       * 只把**此刻真的可见**的行纳入等待（折叠态的行插件会跳过，判不了，交给展开时再判）；
       * 否则一条折叠着的 Paidy 行会把「都渲染好了吗」永远卡在 false，白白等到超时。
       *
       * @param {boolean} [force] 变体切换等「插件马上要重渲染」的场景。
       *   此时占位节点里可能还挂着**上一个变体**的内容，不能把它当成结论，
       *   必须等内容指纹变化、或计时到点。
       */
      watchPaidyRows(force) {
        window.clearInterval(this.paidyJudgeTimer)
        this.paidyJudgeTimer = 0

        const waiting = this.paidyRowItems
          .filter(({ item }) => !item.hasAttribute('data-v5-mr-paidy-empty'))
          // 折叠态的行判不了空（插件不处理不可见节点），等它展开后再判
          .filter(({ item }) => this.isPaidyItemVisible(item))
        if (!waiting.length) return

        const startedAt = Date.now()
        // force：先给此刻的内容记一份指纹，用来判断插件后来「动过没有」
        const signature = force ? this.paidyWidgetSignature() : ''
        let sdkReadyAt = 0

        this.paidyJudgeTimer = window.setInterval(() => {
          const stop = () => {
            window.clearInterval(this.paidyJudgeTimer)
            this.paidyJudgeTimer = 0
          }
          if (!this.isConnected) return stop()

          const allRendered = waiting.every(
            ({ widget }) => widget && !this.isPaidyWidgetEmpty(widget)
          )
          const moved = force && this.paidyWidgetSignature() !== signature

          // 都渲染出来了 → 收工；但 force 模式下「内容没动过」不算结论（可能是旧变体残留）
          if (allRendered && (!force || moved)) return stop()

          const now = Date.now()
          if (!sdkReadyAt && typeof window._paidy === 'function') {
            sdkReadyAt = now
            return
          }

          // force（变体切换）：插件可能比 grace 还慢 —— 只有「内容真的变过」才算有结论，
          //   否则宁可多等，也不要拿上一个变体的残留内容下判断（判错就会留下一条空行）。
          // 非 force：SDK 就绪后给满渲染窗口即可定论。
          const decided = force
            ? moved
            : sdkReadyAt > 0 && now - sdkReadyAt >= V5_MR_PAIDY_RENDER_GRACE
          if (decided || now - startedAt >= V5_MR_PAIDY_MAX_WAIT) {
            stop()
            this.hideEmptyPaidyRows()
          }
        }, V5_MR_PAIDY_TICK)
      }

      /**
       * 变体切换后重新判定分期的显隐。两个方向都要管：
       *
       *   高价 → 低价：原本显示的行可能已不再达门槛。插件刷新后会把内容清掉，
       *               但**不会通知我们**，这一行就会变成一条空白 → 重新判一次空。
       *   低价 → 高价：原本因未达门槛被收起的行可能已经达标，必须给它机会重新渲染。
       *               ⚠ 收起态是隐藏的，插件会跳过它，光靠 pm:refresh 是恢复不了的，
       *               所以要先放出来再刷新。
       *
       * poidy.js 已经在监听同一事件（更新 data-amount + pm:refresh），它做金额、
       * 这里只碰显隐。poidy.js 只取页面「第一个」占位节点，所以这里额外补一次
       * pm:refresh —— 本块的行不是第一个时，这是唯一能让插件重扫它的机会。
       *
       * ⚠ 事件是 `document.dispatchEvent(new CustomEvent('variantChangeEvent', {detail}))`，
       *   没有 bubbles —— 只有挂在 document 上的监听能收到。
       */
      onVariantChange(event) {
        // 聚合入口只记录当前商品的变体，点击时再把最新价格交给公共分期弹窗。
        const variant = event?.detail?.variant
        if (variant && this.installmentVariants.some((item) => String(item.id) === String(variant.id))) {
          this.installmentVariant = variant
        }
        if (!this.paidyRowItems.length) return

        // 先把已收起的行放出来，让插件能扫到（它不处理隐藏的节点）
        const folded = this.paidyRowItems.filter(({ item }) =>
          item.hasAttribute('data-v5-mr-paidy-empty')
        )
        folded.forEach(({ item }) => item.removeAttribute('data-v5-mr-paidy-empty'))
        if (folded.length) this.relayoutRows()

        // 等 poidy.js 的 pm:refresh 生效后重新判一次。
        // force=true：此刻占位节点里可能还是上一个变体的内容，不能当结论。
        window.setTimeout(() => {
          this.ensurePaidyRendered()
          if (typeof window._paidy === 'function') window._paidy('pm:refresh')
          this.watchPaidyRows(true)
        }, 80)
      }

      /**
       * 把判定为空的 Paidy 行收起来；有变化时重排一次折叠结构。
       *
       * 只收「此刻可见」的行：折叠态的行测不到真实渲染结果（visibility:hidden 之下
       * 什么都不可见），判了必错 —— 等它展开时 watchPaidyRows 会再判一次。
       */
      hideEmptyPaidyRows() {
        if (!this.isConnected) return
        let changed = false

        this.paidyRowItems.forEach(({ item, widget }) => {
          if (item.hasAttribute('data-v5-mr-paidy-empty')) return
          if (!this.isPaidyItemVisible(item)) return
          if (!widget || !this.isPaidyWidgetEmpty(widget)) return
          item.setAttribute('data-v5-mr-paidy-empty', '')
          changed = true
        })

        if (changed) this.relayoutRows()
      }

      /**
       * 行被收起后重排折叠结构。
       *
       * 服务端是按「所有行都在」算的折叠行号与 view more，少一行就会错位：
       *   1. 每行的 data-v5-mr-over-pc / -mb 按新的序号重写；
       *   2. 分隔线归它下面那一行，折叠属性与显隐都跟着 owner 走；
       *   3. view more 行按新行数重算该不该出现（不再超过阈值就整行收掉）；
       *   4. 不再需要折叠时回到展开态，否则会残留一批 max-height:0 且没有按钮可点。
       * 幂等：每次都从当前 DOM 重算，重复调用结果一致。
       */
      relayoutRows() {
        if (!this.isConnected) return
        const list = this.querySelector('[data-v5-mr-list]')
        if (!list) return

        const pcRows = parseInt(this.getAttribute('data-v5-mr-pc-rows'), 10) || 4
        const mbRows = parseInt(this.getAttribute('data-v5-mr-mb-rows'), 10) || 2
        const threshold = Math.min(pcRows, mbRows)

        const kids = Array.prototype.slice.call(list.children)
        const items = kids.filter((el) => el.hasAttribute('data-v5-mr-item'))
        // ⚠ view more 行没有 data-v5-mr-item（它只有 __item + __view-more 两个 class），
        //   必须在全部子元素里按 class 找，否则整段 view more 重排会被跳过
        const vmItem = kids.find((el) =>
          el.classList.contains('v5-app-pdp-multi-row__view-more')
        )
        const isHidden = (el) =>
          !el || el.hasAttribute('data-v5-mr-paidy-empty') || el.hasAttribute('data-v5-mr-hidden')

        // 参与折叠的只有没被收起来的行，序号按「有效行」重新排
        const visibleItems = items.filter((el) => !isHidden(el))
        visibleItems.forEach((el, i) => {
          const index = i + 1
          el.toggleAttribute('data-v5-mr-over-pc', index > pcRows)
          el.toggleAttribute('data-v5-mr-over-mb', index > mbRows)
        })
        // 被收起的行已不在序列里，清掉过期的折叠标记（它不再参与折叠）
        items.forEach((el) => {
          if (!isHidden(el)) return
          el.removeAttribute('data-v5-mr-over-pc')
          el.removeAttribute('data-v5-mr-over-mb')
        })

        // 行数不再超过阈值 → view more 整行（连同它上面那条线）收掉
        const showViewMore = visibleItems.length > threshold
        if (vmItem) {
          vmItem.toggleAttribute('data-v5-mr-hidden', !showViewMore)
          vmItem.toggleAttribute('data-v5-mr-vm-hide-pc', visibleItems.length <= pcRows)
          vmItem.toggleAttribute('data-v5-mr-vm-hide-mb', visibleItems.length <= mbRows)
        }

        // 分隔线：归属于紧随其后的那一行，折叠状态与显隐都跟随 owner；
        // 第一条有效行上方不画线（与服务端「首个渲染行不加 divider」一致）
        let seenFirstItem = false
        kids.forEach((el) => {
          if (el.classList.contains('v5-app-pdp-multi-row__divider')) {
            const owner = el.nextElementSibling
            const follow =
              owner && (owner.hasAttribute('data-v5-mr-item') || owner === vmItem) ? owner : null
            if (follow) {
              ;['data-v5-mr-over-pc', 'data-v5-mr-over-mb', 'data-v5-mr-vm-hide-pc', 'data-v5-mr-vm-hide-mb'].forEach(
                (attr) => el.toggleAttribute(attr, follow.hasAttribute(attr))
              )
            }
            el.toggleAttribute('data-v5-mr-hidden', !seenFirstItem || isHidden(owner))
          } else if (el.hasAttribute('data-v5-mr-item') && !isHidden(el)) {
            seenFirstItem = true
          }
        })

        // 每一行都被收掉 → 整块也没什么可显示的
        this.toggleAttribute('data-v5-mr-empty', visibleItems.length === 0)

        // 不再需要折叠：回到展开态，否则折叠规则会继续把行压成 0 高且无处可点
        if (!showViewMore && this.classList.contains('is-collapsed')) {
          this.setCollapsed(false, { silent: true })
        }

        this.syncRowHeights()
      }

      get viewMoreButton() {
        return this.querySelector('[data-v5-mr-view-more]')
      }

      get dialog() {
        return this.querySelector('[data-v5-mr-dialog]')
      }

      onClick(event) {
        const target = event.target
        if (!(target instanceof Element)) return

        // ── 展开 / 收起更多行 ──
        const viewMoreButton = target.closest('[data-v5-mr-view-more]')
        if (viewMoreButton && this.contains(viewMoreButton)) {
          event.preventDefault()
          this.setCollapsed(!this.classList.contains('is-collapsed'))
          return
        }

        // ── 打开弹窗（类型 = 弹窗 的行）──
        const installmentTrigger = target.closest('[data-v5-mr-installment-trigger]')
        if (installmentTrigger && this.contains(installmentTrigger)) {
          event.preventDefault()
          this.openInstallment(installmentTrigger)
          return
        }

        const trigger = target.closest('[data-v5-mr-popup-trigger]')
        if (!trigger || !this.contains(trigger)) return

        const item = trigger.closest('[data-v5-mr-item]')
        if (!item) return

        event.preventDefault()
        this.openPopup(item)
      }

      /** 分期聚合只传商品上下文，文案和供应商配置由 overlay-group 的公共 section 管理。 */
      openInstallment(trigger) {
        const scope = this.closest('.shopify-section') || this.parentElement
        const currentVariant = scope?.querySelector('variant-fields')?.currentVariant || this.installmentVariant
        const variant = this.installmentVariants.find((item) => String(item.id) === String(currentVariant?.id))
        const amount = Number(variant ? currentVariant.price ?? variant.price : this.dataset.installmentAmount)
        if (!this.dataset.installmentProductId || !Number.isFinite(amount)) return

        document.dispatchEvent(new CustomEvent('installment:open', {
          detail: {
            productId: this.dataset.installmentProductId,
            variantId: variant?.id || this.dataset.installmentVariantId,
            amount,
            productUrl: this.dataset.installmentProductUrl,
            variants: this.installmentVariants,
            variant: variant ? currentVariant : this.installmentVariants.find((item) => String(item.id) === String(this.dataset.installmentVariantId)),
            trigger,
          }
        }))
      }

      /**
       * 用该行的富文本打开弹窗
       * @param {HTMLElement} item 行元素 [data-v5-mr-item]
       */
      openPopup(item) {
        const dialog = this.dialog
        const template = item.querySelector('[data-v5-mr-popup]')
        if (!dialog || !template) return

        const body = dialog.querySelector('[data-v5-mr-dialog-body]')
        if (body) {
          body.replaceChildren(document.importNode(template.content, true))
        }

        // caption 是 jds-dialog 的响应式属性，直接赋值即可刷新标题。
        // 标题文本由服务端算好（行内配置的「弹窗标题」，未配置回退到该行文案），
        // 这里只负责按开关决定要不要显示。
        dialog.caption = item.getAttribute('data-v5-mr-popup-title') || ''

        // .jky-v5 jds-dialog 默认 display:none，仅 open="true" 时显示
        dialog.setAttribute('open', 'true')
      }

      /**
       * 展开 / 收起被折叠的行
       * @param {boolean} collapsed
       * @param {{silent?: boolean}} [options] silent 时不做滚动补偿（初始化用）
       */
      setCollapsed(collapsed, options) {
        const opts = options || {}

        this.classList.toggle('is-collapsed', collapsed)

        // 展开时在过渡开始前同步重测一次：
        // 此刻 .is-collapsed 已移除，量到的就是展开态的真实高度。
        // 折叠态若残留任何让 .row 变矮的规则，这里能立刻把 --v5-mr-row-h 修正过来，
        // 且改的是过渡的目标值、不会出现动画中途跳一下。
        if (!collapsed) {
          this.syncRowHeights()
        }

        const button = this.viewMoreButton
        if (button) {
          // aria-expanded 描述的是被控制内容的状态：展开时 true
          button.setAttribute('aria-expanded', collapsed ? 'false' : 'true')
        }

        this.querySelectorAll('[data-v5-mr-vm-label-more]').forEach((el) => {
          el.classList.toggle('hidden', !collapsed)
        })
        this.querySelectorAll('[data-v5-mr-vm-label-less]').forEach((el) => {
          el.classList.toggle('hidden', collapsed)
        })

        // 被折叠的行初始是不可见的（max-height:0 + visibility:hidden），
        // Paidy 插件会跳过这类节点，展开后需要让插件重新扫一遍；
        // 也正是因为折叠态下插件不处理，「空」只能在展开后再判一次。
        if (!collapsed) {
          window.setTimeout(() => {
            this.ensurePaidyRendered()
            this.watchPaidyRows()
          }, 60)
        }

        // 收起后内容变短，若列表顶部已被滚出视口，把列表顶回来，
        // 避免用户停留在下方空白处。
        if (collapsed && !opts.silent) {
          const rect = this.getBoundingClientRect()
          if (rect.top < 0) {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            window.scrollTo({
              top: window.scrollY + rect.top - 16,
              behavior: reduceMotion ? 'auto' : 'smooth',
            })
          }
        }
      }
    }
  )
}
