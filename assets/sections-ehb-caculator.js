if (!customElements.get("ehb-calculator")) {
    class EhbCalculator extends HTMLElement {
        constructor() {
            super();
            this.__parent_dom = this.querySelector(".calculator-left")
        }
        connectedCallback() {
            this.getData()
            !this.render && this.renderModalTrigger()
        }
        getData() {
            this.info = this.info || JSON.parse(this.querySelector('[type="application/json"]').textContent);
            return this.info;
        }
        renderModalTrigger() {
            this.render = true
            const newDiv = document.createElement('div');
            newDiv.innerHTML = this.info.modal_btn ? `<div class="ehb-product-caculator--trigger flex items-center gap-x-3 lg:rounded-lg rounded-md max-w-80 lg:px-4 px-5 lg:py-6 py-3 cursor-pointer mt-3 lg:mt-0 lg:mb-0 mb-3">
            <div class="ehb-product-caculator--trigger-title text-sm lg:text-base font-semibold"><p><span class="underline">${this?.info?.modal_btn}</span></p></div>
            <div class="btn-icon"><jds-icon name="plus-line" class="icon text-3xl"></jds-icon></div>
            </div>` : ''
            newDiv.addEventListener("click", () => {
                ZModle.getInstance(`
                    <div class="lg:px-9 text-center">
                        <div class="ehb-trigger-title lg:text-2xl text-lg font-medium text-black mb-4">${this?.info?.modal_title}</div>
                        <div class="ehb-trigger-des mb-2 lg:text-base text-sm">${this?.info?.modal_subtitle}</div>
                        <div class="w-full lg:max-h-96 max-h-80 overflow-y-auto">
                            ${this?.info?.has_modal_img === 'yes' ? `<img class="w-full h-auto" src="${this?.info?.modal_img}" alt="${this?.info?.modal_img_alt}" />` : '' }
                    
                        </div>
                    </div>
                `, {
                    id: "ehb-product-caculator-modal",
                    class: "ehb-product-caculator--modal"
                })
            })
            if (this.__parent_dom) {
                this.__parent_dom.appendChild(newDiv); 
            }
        }
    }
    customElements.define('ehb-calculator', EhbCalculator);
}