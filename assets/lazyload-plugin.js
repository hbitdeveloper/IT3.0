/**
 * @fileoverview IntersectionObserver 驱动的懒加载实现（通用优化版）。
 * * * 功能：支持图片/视频/iframe/背景图的懒加载。
 * * 优化：通过动态管理属性，解决 visibility: hidden 状态下提前加载的问题。
 * * 通用性：支持 Tab 切换和动态内容添加。
 * 
 * * 文件源码压缩后约2.7KB (未压缩)，Gzip后约1.2KB
 * 
 * @author Kayce wang
 */

const DATA_PROP_PREFIX = 'data-'
const ATTRS = {
  dataSrc: `${DATA_PROP_PREFIX}src`,
  dataSrcset: `${DATA_PROP_PREFIX}srcset`,
  dataLazyload: `${DATA_PROP_PREFIX}lazyload`,
  dataLazyloaded: `${DATA_PROP_PREFIX}lazyloaded`,
  dataBgSrc: `${DATA_PROP_PREFIX}bg-src`,
}

// 永久标记类：用于在 Tab 隐藏后重新识别哪些元素需要懒加载。
const INIT_LAZY_CLASS = 'js-lazy-init'

// 辅助函数：将 data-属性转换为非 data-属性
function moveDataAttr(ele, dataAttr) {
  const val = ele.getAttribute(dataAttr)
  if (val) {
    // 移除 'data-' 前缀
    const realAttr = dataAttr.replace(DATA_PROP_PREFIX, '')
    ele.setAttribute(realAttr, val)
    ele.removeAttribute(dataAttr) // 清理 data-属性
  }
}


/**
 * IntersectionObserver 驱动的懒加载核心类。
 * @typedef {Object} LazyLoadOptions
 * @property {boolean} [once=true] 是否在元素加载后停止观察
 * @property {IntersectionObserverInit} [ObserverOptions] 传递给 IntersectionObserver 构造函数的选项
 * @property {function(Element): void} [afterLoadCb] 元素资源加载完成后执行的回调函数
 */
class IntersectionLazyLoader {
  observer = null
  options = {}

  constructor(options) {
    // 绑定 this
    this.loadSrc = this.loadSrc.bind(this)
    this.loadVideo = this.loadVideo.bind(this)
    this.loadPicture = this.loadPicture.bind(this)

    this.options = options || {}

    this.loadHandlers = {
      IMG: this.loadSrc,
      VIDEO: this.loadVideo,
      PICTURE: this.loadPicture,
      IFRAME: this.loadSrc,
    }

    this.init(options)
  }

  init({ ObserverOptions }) {
    if (this.observer) return

    this.observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const ele = entry.target
          this.onIntersectCb(ele)

          if (this.options.once) {
            this.removeTarget(ele)
          }
          if (this.options.afterLoadCb) {
            this.options.afterLoadCb?.(ele)
          }
        }
      })
    }, ObserverOptions)
  }

  addTarget(ele) {
    if (!ele) return
    this.observer.observe(ele)
  }

  removeTarget(ele) {
    if (!ele) return
    this.observer.unobserve(ele)
  }

  /**
   * 强制加载元素资源（用于 Tab 切换等非滚动触发场景）
   * @param {Element} ele 
   */
  forceLoad(ele) {
    if (!ele) return

    this.onIntersectCb(ele)

    if (this.options.once) {
      this.removeTarget(ele)
    }

    if (this.options.afterLoadCb) {
      this.options.afterLoadCb?.(ele)
    }
  }

  // 加载 <source> 元素 (srcset/src)
  loadSources(sourceEles) {
    if (!sourceEles?.length) return
    sourceEles.forEach((ele) => {
      moveDataAttr(ele, ATTRS.dataSrcset)
      moveDataAttr(ele, ATTRS.dataSrc)
    })
  }

  // 加载 <video> 元素
  loadVideo(videoEle) {
    if (!videoEle) return
    const sourceEles = videoEle.querySelectorAll('source')

    if (sourceEles && sourceEles.length) {
      this.loadSources(sourceEles)
    }

    this.loadSrc(videoEle)

    videoEle.load() // 触发 Video 加载
  }

  // 加载 背景图
  loadBgImg(ele) {
    if (!ele) return
    const bgSrcVal = ele.getAttribute(ATTRS.dataBgSrc)
    if (bgSrcVal) {
      ele.style.backgroundImage = `url(${bgSrcVal})`
      ele.removeAttribute(ATTRS.dataBgSrc)
    }
  }

  // 加载 有 src 和 srcset 属性的元素 (IMG, IFRAME, VIDEO)
  loadSrc(ele) {
    moveDataAttr(ele, ATTRS.dataSrc)
    moveDataAttr(ele, ATTRS.dataSrcset)
  }

  // 加载 <picture> 元素
  loadPicture(ele) {
    if (!ele) return

    const sourceEles = ele.querySelectorAll('source')
    if (sourceEles && sourceEles.length) {
      this.loadSources(sourceEles)
    }

    const imgEle = ele.querySelector('img')
    if (imgEle) {
      this.loadSrc(imgEle)
    }
  }

  // 元素进入视口时的回调
  onIntersectCb(ele) {
    if (ele.getAttribute(ATTRS.dataLazyloaded)) return

    const tagName = ele.tagName?.toUpperCase()
    const load = this.loadHandlers[tagName]
    let loaded = false

    // 触发资源加载
    if (load) {
      load(ele)
      loaded = true
    }

    // 处理背景图
    if (ele.getAttribute(ATTRS.dataBgSrc)) {
      this.loadBgImg(ele)
      loaded = true
    }

    // 统一设置加载完成标记
    if (loaded) {
      ele.setAttribute(ATTRS.dataLazyloaded, 'true')
      ele.removeAttribute(ATTRS.dataLazyload) // 移除懒加载标记
    }
  }
}


/**
 * 懒加载插件的封装类。负责 DOM 查询、注册到 LazyLoader 并处理可见性管理
 */
export default class LazyLoadPlugin {
  lazyLoader = null
  options = {}

  constructor(options) {
    this.options = options
    this.lazyLoader = new IntersectionLazyLoader(this.options)

    // 初始化时，标记所有初始懒加载元素
    this.initialMarkLazyElements()
  }

  /**
   * 初始标记：将所有带有 data-lazyload 属性的元素打上永久标记，用于后续的可见性切换。
   */
  initialMarkLazyElements() {
    const selector = `[${ATTRS.dataLazyload}]:not([${ATTRS.dataLazyloaded}])`
    document.querySelectorAll(selector).forEach(ele => {
      if (!ele.classList.contains(INIT_LAZY_CLASS)) {
        ele.classList.add(INIT_LAZY_CLASS)
      }
    })
  }

  /**
   * 扫描 DOM 并添加未加载的懒加载元素到 IntersectionObserver 中观察。
   * 用于：首次加载、动态内容添加。
   * @param {HTMLElement} [container] - 限制扫描范围的容器元素 (可选)
   * @param {boolean} [forceCheck=false] - 是否在添加观察者后立即对元素进行加载检查（用于 Tab 切换）
   */
  update(container, forceCheck = false) {
    const parent = container || document
    // 查找所有尚未加载且带有 data-lazyload 标记的元素
    const selector = `[${ATTRS.dataLazyload}]:not([${ATTRS.dataLazyloaded}])`
    const lazyloadEles = parent.querySelectorAll(selector)

    lazyloadEles.forEach((ele) => {
      this.lazyLoader.addTarget(ele)

      if (forceCheck) {
        // 强制加载元素，用于 Tab 切换后立即加载视口内资源
        this.lazyLoader.forceLoad(ele)
      }
    })
  }

  // --- 可见性管理 (Tab 切换) 辅助函数 ---

  /**
   * 移除容器内未加载元素的懒加载标记和观察，用于内容隐藏（visibility: hidden）
   * @param {HTMLElement} container 
   */
  deactivateContainer(container) {
    if (!container) return;
    const selector = `[${ATTRS.dataLazyload}]:not([${ATTRS.dataLazyloaded}])`
    const elementsToDeactivate = container.querySelectorAll(selector)

    elementsToDeactivate.forEach(ele => {
      this.lazyLoader.removeTarget(ele)
      // 移除 data-lazyload 属性，阻止 IO 提前触发
      ele.removeAttribute(ATTRS.dataLazyload)
    })
  }

  /**
   * 重新添加懒加载标记，并调用 update/forceCheck，用于内容显示
   * @param {HTMLElement} container 
   */
  activateContainer(container) {
    if (!container) return

    // 1. 重新标记所有需要懒加载但尚未加载的元素
    const selectorToActivate = `.${INIT_LAZY_CLASS}:not([${ATTRS.dataLazyloaded}])`
    const elementsToActivate = container.querySelectorAll(selectorToActivate)

    elementsToActivate.forEach(ele => {
      // 重新添加 data-lazyload 属性
      ele.setAttribute(ATTRS.dataLazyload, 'true')
    });

    // 2. 扫描容器，将元素添加到 IO 观察，并强制检查加载
    this.update(container, true)
  }
}


// ====================================================================
// --- 示例用法 ---
// ====================================================================

/**
 * @Step1 实例化插件
 * * const lazyLoader = new LazyLoadPlugin({
 * *   once: true,
 * *   ObserverOptions: { rootMargin: '100px 0px' },
 * *   afterLoadCb: (ele) => {
 * *     console.log('资源已加载:', ele)
 * *   }
 * * })
 * 
 * @Step2 初始加载：在 DOMContentLoaded 后对所有初始内容调用 update
 * * document.addEventListener('DOMContentLoaded', () => {
 * *   lazyLoader.update()
 * * })
 * 
 * @Tab切换示例 (假设使用 visibility: hidden/visible 控制 Tab 内容)
 * 
 * * // 当前可见的 Tab 容器
 * * let currentActiveTabContainer = document.getElementById('tab-1-content')
 * 
 * * function switchTab(newTabId) {
 * *   const newContainer = document.getElementById(`tab-${newTabId}-content`)

 * *   // 隐藏旧容器：移除懒加载标记，防止 IO 提前触发
 * *   if (currentActiveTabContainer) {
 * *     currentActiveTabContainer.style.visibility = 'hidden'
 * *     lazyLoader.deactivateContainer(currentActiveTabContainer)
 * *   }

 * *   // 显示新容器：重新添加懒加载标记，并强制加载视口内资源
 * *   if (newContainer) {
 * *     newContainer.style.visibility = 'visible'
 * *     lazyLoader.activateContainer(newContainer)
 * *   }

 * *   currentActiveTabContainer = newContainer
 * * }
 * 
 * @动态内容加载示例 (例如 AJAX 加载更多内容)
 * 
 * * // 假设 newContentParent 是新插入 DOM 的父容器
 * * function loadMoreContent(newContentParent) {
 * *   // 假设新内容已插入 DOM，且带有 data-src 和 data-lazyload 标记

 * *   // 调用 update，仅对新插入的容器进行扫描和观察 (无需强制检查，等待滚动)
 * *   lazyLoader.update(newContentParent)
 * * }
 */
