if (!customElements.get('v5-product-description')) {
  customElements.define('v5-product-description', class extends HTMLElement {
    connectedCallback() {
      this.contentDOM = this.querySelector('.description-content')
      this.btn = this.querySelector('button[data-view-more-text]')
      if (!this.contentDOM || !this.btn) return

      this.viewMoreText = this.btn.dataset.viewMoreText || ''
      this.hideText = this.btn.dataset.hideText || ''
      this.showAllDes = this.btn.dataset.showAllDes === 'true'
      this.productTitle = this.btn.dataset.productTitle || ''

      this.btn.setAttribute('aria-expanded', 'false')
      this.btn.addEventListener('click', () => this.toggle())
      this.contentDOM.addEventListener('transitionend', () => this.onTransitionEnd())

      this.ro = new ResizeObserver(() => this.scheduleUpdate())
      this.ro.observe(this.contentDOM)

      this.scheduleUpdate()
      document.fonts?.ready?.then(() => this.scheduleUpdate())
    }

    disconnectedCallback() {
      this.ro?.disconnect()
    }

    scheduleUpdate() {
      cancelAnimationFrame(this._raf)
      this._raf = requestAnimationFrame(() => this.update())
    }

    /* 获取内容真实高度（临时清除 max-height 限制后测量） */
    getFullHeight() {
      const prev = this.contentDOM.style.maxHeight
      this.contentDOM.style.maxHeight = ''
      const h = this.contentDOM.scrollHeight
      this.contentDOM.style.maxHeight = prev
      return h
    }

    toggle() {
      const expanding = !this.btn.classList.contains('active')

      if (expanding) {
        const full = this.getFullHeight()
        this.contentDOM.style.maxHeight = full + 'px'
      } else {
        this.contentDOM.style.maxHeight = this.contentDOM.scrollHeight + 'px'
        // 强制回流后清除，过渡回 CSS 折叠高度
        this.contentDOM.offsetHeight
        this.contentDOM.style.maxHeight = ''
      }

      this.btn.setAttribute('aria-expanded', String(expanding))
      this.btn.classList.toggle('active', expanding)
      this.contentDOM.classList.toggle('active', expanding)
      this.btn.querySelector('span').textContent = expanding ? this.hideText : this.viewMoreText

      if (typeof gaPushDataLayer === 'function') {
        gaPushDataLayer('5.0_products_details_page_user_clicks', {
          product_spu_name: this.productTitle,
          module: 'Text Display',
          button_name: expanding ? this.viewMoreText : this.hideText,
        })
      }
    }

    onTransitionEnd() {
      // 收起动画结束后，确保没有残留的 inline max-height
      if (!this.btn.classList.contains('active')) {
        this.contentDOM.style.maxHeight = ''
      }
    }

    update() {
      if (!this.contentDOM || !this.btn) return
      if (this.contentDOM.style.maxHeight) return // 动画进行中，跳过

      const overflow = this.getFullHeight() > this.contentDOM.offsetHeight + 1

      if (!overflow) {
        this.contentDOM.classList.remove('has-overflow', 'active')
        this.btn.classList.remove('active')
        this.btn.setAttribute('aria-expanded', 'false')
        this.btn.classList.add('!hidden')
        return
      }

      this.contentDOM.classList.add('has-overflow')
      const expanded = this.showAllDes || this.btn.classList.contains('active')
      this.btn.classList.remove('!hidden')

      if (expanded) {
        this.contentDOM.style.maxHeight = this.getFullHeight() + 'px'
        this.btn.querySelector('span').textContent = this.hideText
      }
      this.btn.setAttribute('aria-expanded', String(expanded))
      this.btn.classList.toggle('active', expanded)
      this.contentDOM.classList.toggle('active', expanded)
    }
  })
}
