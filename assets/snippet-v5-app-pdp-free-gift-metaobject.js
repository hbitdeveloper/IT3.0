if (!customElements.get('v5-app-pdp-free-gift-metaobject')) {
  customElements.define('v5-app-pdp-free-gift-metaobject', class V5AppPdpFreeGiftMetaobject extends HTMLElement {
    constructor() {
      super()
      this.timer = null
      this.onVariantChange = this.onVariantChange.bind(this)
      this.openRules = this.openRules.bind(this)
    }
    connectedCallback() {
      this.dialogBtn = this.querySelector('[data-dialog-btn]')
      this.dialogBtn?.addEventListener('click', this.openRules)
      this.countdownDOM = this.querySelector('[data-count-down]')
      if (this.countdownDOM) {
        this.endsInText = this.countdownDOM.getAttribute('data-ends-in-text') || ''
        this.countdownLabelText = (this.countdownDOM.getAttribute('data-countdown-label-text') || '').split(',')
        const current = Number(this.countdownDOM.getAttribute('data-shopify-timestamp')) * 1000
        const endTimestamp = this.countdownDOM.getAttribute('data-end-timestamp')
        const target = endTimestamp ? Number(endTimestamp) * 1000 : NaN
        if (Number.isFinite(current) && Number.isFinite(target)) {
          this.countdownClock ||= { current, target, started: performance.now() }
        }
      }
      document.addEventListener('variantChangeEvent', this.onVariantChange)
      const variantId = new URL(window.location.href).searchParams.get('variant') || this.getAttribute('data-initial-variant-id')
      this.setVariant(variantId)
    }
    disconnectedCallback() {
      clearTimeout(this.timer)
      document.removeEventListener('variantChangeEvent', this.onVariantChange)
      this.dialogBtn?.removeEventListener('click', this.openRules)
      this.dialog?.remove()
      this.dialog = null
    }
    onVariantChange(event) {
      this.setVariant(event.detail?.variant?.id)
    }
    setVariant(variantId) {
      const hidden = String(variantId ?? '') !== this.parentElement.dataset.giftVariantId
      this.parentElement.classList.toggle('hidden', hidden)
      this.updateCountdown()
    }
    openRules() {
      if (!this.dialog) {
        this.dialog = document.createElement('jds-dialog')
        this.dialog.style = '--jds-dialog-index:20000'
        const content = (this.dialogBtn.getAttribute('data-content') || '').replace(/<(h[1-6]|p)[^>]*?>\s*<\/\1>/gi, '<br>')
        this.dialog.innerHTML = `<div class="jds-rte">${content}</div>`
        document.body.appendChild(this.dialog)
      }
      this.dialog.setAttribute('open', true)
      gaPushDataLayer('5.0_products_details_page_user_clicks', {
        product_spu_name: this.getAttribute('data-product-title'),
        module: 'Free Gift',
        position: this.querySelector('h4')?.textContent?.trim() || '',
        button_name: this.dialogBtn.textContent?.trim(),
      })
    }
    updateCountdown() {
      clearTimeout(this.timer)
      this.timer = null
      if (!this.countdownClock || this.parentElement.classList.contains('hidden') || this.parentElement.style.display === 'none') return

      const { current, started, target } = this.countdownClock
      const leftTime = (target - current - (performance.now() - started)) / 1000
      if (leftTime <= 0) {
        this.parentElement.style.display = 'none'
        return
      }

      if (!this.countdownValues) {
        const label = document.createElement('span')
        label.className = 'text-black/65 text-sm lg:text-base mr-1 lg:mr-3'
        label.textContent = this.endsInText
        const nodes = [label]
        this.countdownValues = Array.from({ length: 4 }, () => document.createElement('span'))
        this.countdownValues.forEach((node, index) => {
          node.className = 'text-[#242F20] font-semibold text-sm lg:text-lg'
          if (index) {
            const separator = document.createElement('span')
            separator.className = `${node.className} -mt-0.5`
            separator.textContent = ':'
            nodes.push(separator)
          }
          nodes.push(node)
        })
        this.countdownDOM.replaceChildren(...nodes)
      }

      const values = [Math.floor(leftTime / 86400), Math.floor(leftTime / 3600) % 24, Math.floor(leftTime / 60) % 60, Math.floor(leftTime) % 60]
      this.countdownValues.forEach((node, index) => {
        const text = `${String(values[index]).padStart(2, '0')} ${this.countdownLabelText[index]?.trim() || ''}`
        if (node.textContent !== text) node.textContent = text
      })
      this.timer = setTimeout(() => this.updateCountdown(), 1000)
    }
  })
}
