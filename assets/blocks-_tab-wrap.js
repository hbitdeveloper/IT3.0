if (!customElements.get("jky-v-tabs-wrap")) {
  class JkyVTabsWrap extends HTMLElement {
    constructor() {
      super()
      this.activeTabIndex = 0
      this.needWatchNavScroll = false
      // 是否需要吸顶Header导航栏
      this.needStickyHeader = this.getAttribute('data-sticky-header') === 'true'
      // 是否需要左右箭头
      this.isNeedMbArrow = this.getAttribute('data-is-need-mb-arrow') === 'true'
    }

    connectedCallback() {
      this.tabNavWrap = this.querySelector('.tab-nav-wrap')
      this.tabNavUl = this.querySelector('.tabs-nav-ul')
      this.tabNavIndicator = this.tabNavUl.querySelector('.tab-nav-indicator')
      this.tabContentWrap = this.querySelector('.tabs-content-wrap')
      this.blocksTabItems = this.querySelectorAll('.blocks-tab-item')
      this.tabContents = this.querySelectorAll('.tab-content')

      if (this.blocksTabItems.length > 0) {
        this.initDOM()

        // 需要吸顶Header导航栏，才执行
        this.needStickyHeader && this.watchFixedNav()

        // 延迟初始化事件和首次内容更新
        Promise.resolve().then(() => this.initEvents())
      }
    }

    disconnectedCallback() {
      this.updateIndicator && window.removeEventListener("resize", this.updateIndicator)
      this.updateNavScroll && this.tabNavUl.removeEventListener('scroll', this.updateNavScroll)
      this.updateTabNavTop && window.removeEventListener("scroll", this.updateTabNavTop)
    }

    initDOM() {
      // 每个实例使用独立 id，避免多个标签组件的 ARIA 控件关联冲突。
      const instanceId = this.accessibilityId ||= `tabs-${++JkyVTabsWrap.instanceCount}`
      // 创建 tab nav ul
      this.blocksTabItems.forEach((item, index) => {
        const tabNav = item.querySelector('.tab-nav')
        if (!tabNav) return
        const tabName = tabNav.innerHTML
        const tabElement = document.createElement('li')
        tabElement.classList.add('tab-nav-item')

        // active 第一个
        if (index === 0) tabElement.classList.add('active')

        // 新增 ARIA：tab 语义与面板关联（不改变原有样式/逻辑）
        const tabId = `v-tab-${instanceId}-${index}`
        const panelId = `v-tabpanel-${instanceId}-${index}`
        tabElement.setAttribute('role', 'tab')
        tabElement.id = tabId
        tabElement.setAttribute('aria-selected', index === 0 ? 'true' : 'false')
        tabElement.setAttribute('aria-controls', panelId)
        // 不再只让选中项进入 Tab 顺序；所有标签都能直接通过 Tab 聚焦。
        tabElement.tabIndex = 0

        const content = item.querySelector('.tab-content')
        if (content) {
          content.id = panelId
          content.setAttribute('role', 'tabpanel')
          content.setAttribute('aria-labelledby', tabId)
        }

        tabElement.innerHTML = tabName
        this.tabNavUl.appendChild(tabElement)
      })

      this.tabNavUl.setAttribute('role', 'tablist')
      this.tabNavUl.classList.remove('invisible')

      // 获取所有的 tab-nav-item
      this.tabNavItems = this.tabNavUl.querySelectorAll('.tab-nav-item')

      // 检查容器 实际渲染宽度，更新容器对齐样式
      if (this.tabNavUl.scrollWidth > this.tabNavUl.offsetWidth) {
        this.needWatchNavScroll = true
        this.tabNavUl.style.justifyContent = 'flex-start'
        this.tabNavUl.classList.add('lg:px-10')
        if (this.isNeedMbArrow) {
          this.querySelector('.tab-nav-next').classList.remove('opacity-0', 'invisible')
        }
      }

      // 更新 tab content wrap 样式
      const length = this.tabContents.length
      if (length > 0) {
        this.tabContentWrap.style.width = `${length * 100}%`
        this.blocksTabItems.forEach(item => item.style.width = `${100 / length}%`)
      }

      // 更新 tab indicator
      this.updateTabIndicator()

      setTimeout(() => this.updateTabContent(false, false), 500);
    }
    initEvents() {
      // 注册 click 事件
      this.tabNavItems.forEach((item, index) => {
        item.addEventListener('click', () => {
          const isActive = item.classList.contains('active')
          this.tabNavItems.forEach(item => item.classList.remove('active'))
          item.classList.add('active')

          // 同步 ARIA 选中态
          this.tabNavItems.forEach((nav, i) => {
            const selected = i === index
            nav.setAttribute('aria-selected', selected ? 'true' : 'false')
            nav.tabIndex = 0
          })

          this.activeTabIndex = index

          // 处理横向滚动
          this.needWatchNavScroll && scrollContentXSmoothly(item, this.tabNavUl)

          // 更新 tab indicator
          this.updateTabIndicator()

          // 更新 tab content
          this.updateTabContent(isActive)

          // GA埋码
          const title = this.parentElement.querySelector('div:not(.jky-v-tabs-wrap)').querySelector('.blocks-content-heading .hidden').textContent.trim();
          const event_parameters = {
              "module": title,
              "position": index + 1,
              "button_name": item.textContent.trim()
          };
          gaPushDataLayer("vtab_user_click", event_parameters);
        })
        // 新增键盘方向键导航（不改变原有 click 逻辑）
        item.addEventListener('keydown', (e) => {
          if (e.target !== item || e.defaultPrevented) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            if (!e.repeat) item.click()
            return
          }
          let targetIndex = null
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            targetIndex = (index + 1) % this.tabNavItems.length
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            targetIndex = (index - 1 + this.tabNavItems.length) % this.tabNavItems.length
          } else if (e.key === 'Home') {
            targetIndex = 0
          } else if (e.key === 'End') {
            targetIndex = this.tabNavItems.length - 1
          }
          if (targetIndex !== null) {
            e.preventDefault()
            // 方向键只移动焦点，不再自动点击切换；按 Enter 或空格才激活标签。
            this.tabNavItems[targetIndex].focus({ preventScroll: true })
            this.needWatchNavScroll && scrollContentXSmoothly(this.tabNavItems[targetIndex], this.tabNavUl)
          }
        })
      })

      // 注册 事件  
      if (this.isNeedMbArrow) {
        const prevBtn = this.querySelector('.tab-nav-prev')
        const nextBtn = this.querySelector('.tab-nav-next')
        prevBtn.addEventListener('click', () => this.slidePrev())
        nextBtn.addEventListener('click', () => this.slideNext())
        // 新增 arrow 键盘触发（不改变原有 click 逻辑）
        prevBtn.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault()
            this.slidePrev()
          }
        })
        nextBtn.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault()
            this.slideNext()
          }
        })
      }

      // 监听 nav 滚动事件
      if (this.needWatchNavScroll && this.isNeedMbArrow) {
        this.watchNavScroll = this.watchNavScroll.bind(this)
        this.updateNavScroll = debounce(this.watchNavScroll, 100)
        this.tabNavUl.addEventListener('scroll', this.updateNavScroll)
      }

      // 监听 scroll 事件
      if (this.needStickyHeader) {
        this.watchFixedNav = this.watchFixedNav.bind(this)
        this.updateTabNavTop = debounce(this.watchFixedNav, 100)
        window.addEventListener("scroll", this.updateTabNavTop)
      }

      // 监听 resize 事件，更新 tab nav indicator
      this.updateTabIndicator = this.updateTabIndicator.bind(this)
      this.updateIndicator = debounce(this.updateTabIndicator, 100)
      window.addEventListener("resize", this.updateIndicator)
    }

    // 更新导航滚动状态
    watchNavScroll() {
      const scrollLeft = this.tabNavUl.scrollLeft
      const scrollWidth = this.tabNavUl.scrollWidth
      const offsetWidth = this.tabNavUl.offsetWidth

      // 如果滚动到最右侧，隐藏右侧滚动按钮
      if (scrollLeft === 0) {
        this.querySelector('.tab-nav-prev').classList.add('opacity-0', 'invisible')
        this.querySelector('.tab-nav-next').classList.remove('opacity-0', 'invisible')
      }
      // 如果滚动到最右侧，隐藏右侧滚动按钮
      else if (scrollLeft + offsetWidth >= scrollWidth - 1) {
        this.querySelector('.tab-nav-prev').classList.remove('opacity-0', 'invisible')
        this.querySelector('.tab-nav-next').classList.add('opacity-0', 'invisible')
      }
      else {
        this.querySelector('.tab-nav-prev').classList.remove('opacity-0', 'invisible')
        this.querySelector('.tab-nav-next').classList.remove('opacity-0', 'invisible')
      }
    }

    // 更新 indicator 位置
    updateTabIndicator() {
      const activeTab = this.tabNavUl.querySelector('.tab-nav-item.active')
      // 更新 tab indicator
      this.tabNavIndicator.style.width = activeTab.offsetWidth + 'px'
      this.tabNavIndicator.style.left = activeTab.offsetLeft + 'px'
    }

    // 更新 tab content
    updateTabContent(isActive = false, scroll = true) {
      requestAnimationFrame(() => {
        this.tabContentWrap.style.transform = `translateX(-${this.activeTabIndex * 100 / this.tabContents.length}%)`
        this.tabContentWrap.style.height = 'auto' || `${this.tabContents[this.activeTabIndex].offsetHeight}px`

        // 滚动到当前项
        const bottom = parseInt(this.tabNavWrap.getBoundingClientRect()?.bottom) || 0
        const top = parseInt(this.tabContentWrap.getBoundingClientRect().top) || 0
        const rowGap = parseFloat(getComputedStyle(this).getPropertyValue("row-gap")) || 0
        if (scroll) window.scrollTo({
          top: top - bottom - Math.round(rowGap) + window.scrollY,
          behavior: isActive ? 'smooth' : 'auto' // 只有点击当前项时才平滑滚动
        })

        this.blocksTabItems.forEach((item, i) => {
          if (i === this.activeTabIndex) {
            item.classList.remove('invisible')
            const panel = item.querySelector('.tab-content')
            if (panel) panel.setAttribute('aria-hidden', 'false')
          } else {
            item.classList.add('invisible')
            const panel = item.querySelector('.tab-content')
            if (panel) panel.setAttribute('aria-hidden', 'true')
          }
        })
      })
    }

    slidePrev() {
      const index = Math.max(0, this.activeTabIndex - 1)
      this.slideTo(index)
    }

    slideNext() {
      const index = Math.min(this.activeTabIndex + 1, this.tabNavItems.length - 1)
      this.slideTo(index)
    }

    slideTo(index) {
      this.activeTabIndex = index
      this.tabNavItems[index].click();
    }

    getHeaderHeight() {
      const headerEl = document.querySelector('.jky-header') || document.querySelector('header-v5')
      let headerOffset = 0
      if (headerEl) {
        const pos = getComputedStyle(headerEl).position
        // 只有头部真正吸附（sticky/fixed）时才需要为它让位
        if (pos === 'sticky' || pos === 'fixed') {
          // style.top<0 表示头部已被上推隐藏，此时 tab 导航可贴到视口顶部
          const headerTop = parseFloat(headerEl.style.top) || 0
          if (headerTop >= 0) {
            headerOffset = parseFloat(getComputedStyle(document.body).getPropertyValue("--jky-header-h")) || 0
          }
        }
      }

      return headerOffset
    }

    watchFixedNav() {
      const fixedNav = document.querySelector('.blocks-navs.pos_show')
      if (fixedNav) {
        this.tabNavWrap.style.top = `${this.getHeaderHeight() + fixedNav.offsetHeight - 1}px`
      } else {
        this.tabNavWrap.style.top = `${this.getHeaderHeight()}px`
      }
    }
  }

  JkyVTabsWrap.instanceCount = 0
  customElements.define('jky-v-tabs-wrap', JkyVTabsWrap);
}
