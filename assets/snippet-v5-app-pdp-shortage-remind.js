if (!customElements.get('product-shortage')) {
  customElements.define('product-shortage', class ProductShortage extends HTMLElement {
    constructor() {
      super();

      this.addEventListener('click', this.bindEvents);
    }
    bindEvents() {
      if (this.querySelector(".product-shortage-container")) {
        this.shortage = this.querySelector(".product-shortage-container")
        const strings = this.strings = {
          title: this.shortage.getAttribute("data-title"),
          content: this.shortage.getAttribute("data-content"),
          email_placeholder: this.shortage.getAttribute("data-email_placeholder"),
          shortage_policy: this.shortage.getAttribute("data-shortage_policy"),
          email_empty_info: this.shortage.getAttribute("data-email_empty_info"),
          email_error_info: this.shortage.getAttribute("data-email_error_info"),
          policy_empty_info: this.shortage.getAttribute("data-policy_empty_info"),
          shortage_submit: this.shortage.getAttribute("data-shortage_submit"),
          shortage_reminds_success: this.shortage.getAttribute("data-shortage_reminds_success"),
          shortage_reminds_error: this.shortage.getAttribute("data-shortage_reminds_error"),
        }
        const variant_obj = {
          sku: this.shortage.getAttribute("variant-sku"),
          sku_goods_name: this.shortage.getAttribute("variant-sku_goods_name"),
          goods_name: this.shortage.getAttribute("variant-goods_name"),
          source: this.shortage.getAttribute("variant-source"),
          cr: window.pageInfo.cr,
          variant_id: this.shortage.getAttribute("variant-id"),
          goods_url: window.location.pathname.replace("/products/", "")
        }

        const onsubmitcall = (params) => {
          if (params.response && params.response.code === 200) {
            const msg = document.querySelector("product-shortage .product-shortage-container").getAttribute("data-shortage_reminds_success") || 'Success'
            pushSuccessMessage(msg);
            document.querySelector('.popup__product-shortage')?.querySelector('.close')?.click()
          } else {
            const msg = document.querySelector("product-shortage .product-shortage-container").getAttribute("data-email_error_info") || params?.response?.message
            pushErrorMessage(msg);
          }
        }

        ZModle.getInstance(
          `<div class="flex flex-col">
                  <div class="title">${strings.title}</div>
                  <div class="subtitle">${strings.content}</div>
                  <jky-form data-scroll="false" onsubmitcall="" jky-form-id="product-shortage-form" class="">
                    <form data-action="/osconsumerapi/v1/notice/add">
                      <div class="newbee-form newbee-form_shortage">
                        <div class="form-row flex full">
                          <div class="form-item required" data-field="input">
                            <input
                              type="email"
                              id="email"
                              name="email"
                              placeholder="${strings.email_placeholder}"
                              data-error="${strings.email_empty_info}" data-value="email" data-reg="email"
                              data-regerror="${strings.email_error_info}"
                            >
                          </div>
                        </div>

                        <div style="margin-top: 6px;" class="form-row form-row_check_box flex full">
                          <div class="form-item required" data-field="check_box" data-error="${strings.policy_empty_info}">
                            <jky-checkbox class="jky-checkbox_shortage jky-checkbox">
                              <label class="jky-checkbox">
                                <span class="jky-checkbox-input">
                                  <input type="checkbox" class="jky-checkbox-original" data-value="agree_recevie_shortage">
                                  <span class="jky-checkbox-inner"></span>
                                </span>

                                <span class="jky-checkbox-label">
                                  <span class="jky-agree">${strings.shortage_policy}</span>
                                </span>
                              </label>
                            </jky-checkbox>
                          </div>
                        </div>

                        <div style="display: none;" class="form-row flex  full">
                          <div class="form-item form-item_const" data-field="input">
                            <input type="text" id="shortage_sku" name="sku" data-error="" data-value="sku" data-reg="" value="${variant_obj.sku}" data-regerror="">
                          </div>
                        </div>

                        <div style="display: none;" class="form-row flex  full">
                          <div class="form-item form-item_const" data-field="input">
                            <input type="text" id="shortage_sku_goods_name" name="sku_goods_name" data-error="" data-value="sku_goods_name" data-reg="" value="${variant_obj.sku_goods_name}" data-regerror="">
                          </div>
                        </div>

                        <div style="display: none;" class="form-row flex  full">
                          <div class="form-item form-item_const" data-field="input">
                            <input type="text" id="shortage_goods_name" name="goods_name" data-error="" data-value="goods_name" data-reg="" value="${variant_obj.goods_name}" data-regerror="">
                          </div>
                        </div>

                        <div style="display: none;" class="form-row flex  full">
                          <div class="form-item form-item_const" data-field="input">
                            <input type="text" id="shortage_source" name="source" data-error="" data-value="source" data-reg="" value="${variant_obj.source}" data-regerror="">
                          </div>
                        </div>

                        <div style="display: none;" class="form-row flex  full">
                          <div class="form-item form-item_const" data-field="input">
                            <input type="text" id="shortage_cr" name="cr" data-error="" data-value="cr" data-reg="" value="${variant_obj.cr}" data-regerror="">
                          </div>
                        </div>

                        <div style="display: none;" class="form-row flex  full">
                          <div class="form-item form-item_const" data-field="input">
                            <input type="text" id="shortage_variant_id" name="variant_id" data-error="" data-value="variant_id" data-reg="" value="${variant_obj.variant_id}" data-regerror="">
                          </div>
                        </div>

                        <div style="display: none;" class="form-row flex  full">
                          <div class="form-item form-item_const" data-field="input">
                            <input type="text" id="shortage_goods_url" name="goods_url" data-error="" data-value="goods_url" data-reg="" value="${variant_obj.goods_url}" data-regerror="">
                          </div>
                        </div>

                        <div class="newbee-form_submit flex" style="justify-content: flex-start;">
                          <button class="jky-v5-button form_sub_btn z-button-middle">${strings.shortage_submit}</button>
                        </div>
                      </div>
                    </form>
                  </jky-form>
                </div>`,
          {
            id: `popup__product-shortage--${variant_obj.variant_id}`,
            class: "popup__product-shortage",
            cb: (el) => {
              const jkyForm = el.querySelector("jky-form")
              jkyForm.setAttribute("onsubmitcall", onsubmitcall)
            }
          }
        )
      }
    }
  })
}