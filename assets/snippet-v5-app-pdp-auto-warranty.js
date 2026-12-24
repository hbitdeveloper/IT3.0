if (!customElements.get('v5-app-pdp-auto-warranty')) {
  customElements.define('v5-app-pdp-auto-warranty', class V5AppPdpAutoWarranty extends HTMLElement {
    constructor() {
      super()
    }
    connectedCallback() {
      this.querySelector('[data-add-to-cart-btn]').addEventListener('click', (e) => {
        const target = e.currentTarget
        const skuId = target.getAttribute('data-sku-id')
        if (!skuId || target.hasAttribute('disabled')) return

        // loading
        target.classList.add('loading')

        // 触发添加到购物车的事件
        const cart = document.querySelector('cart-drawer,jky-cart');

        fetch('/cart/add.js', {
          credentials: 'same-origin',
          headers: {
            'X-Requested-With': 'XMLHttpRequest',
            'Content-Type': 'application/json;',
          },
          method: 'POST',
          body: JSON.stringify({ items: [{ id: Number(skuId), quantity: 1 }], ...(fixRefreshCartDom ? fixRefreshCartDom() : {}) }),
        }).then((r) => {
          let { status, statusText } = r

          if (cart && cart.renderContents) {
            cart.renderContents(r);
          } else {
            window.location.href = '/cart';
          }

          if (status === 422) {
            r.json().then(errorData => {
              const message = errorData.message || statusText
              pushErrorMessage(message)
            })
          }
        }).catch(err => {
          console.error(err)
        }).finally(() => {
          // 移除loading
          target.classList.remove('loading')
          if (cart && cart.classList.contains('is-empty')) cart.classList.remove('is-empty')

          // 数据埋码
          gaPushDataLayer('5.0_products_details_page_user_clicks', {
            product_spu_name: this.getAttribute('data-product-title'), // 识别页面产品spu标题名称text
            module: " Extended Warranty", // 固定名称 Extended Warranty
            position: this.querySelector('h4')?.textContent?.trim() || '', // 识别配置产品sku名称 text
            button_name: "AddToCart", // 固定按钮内容AddToCart
          })
        })
      })
    }
  })
}