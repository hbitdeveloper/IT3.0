if (!customElements.get("jky-subs-modal")) {
  class JkySubsModal extends HTMLElement {
    constructor() {
      super();
    }

    initModal() {
      const template = this.querySelector("template");
      if (!template) return;
      if (!template.content) return;
      if (!template.content.firstElementChild) return;
      const templateEl = template.content.firstElementChild.cloneNode(true)

      window.ZModle.getInstance(`<div class="jds-rte">${templateEl?.querySelector('.subs-modal-content')?.innerHTML}</div>`, {
        id: this.getAttribute("id"),
        header: `${templateEl?.querySelector('.subs-modal-header')?.innerHTML}`,
        class: 'subs-banner-modal'
      })
    }

    connectedCallback() {
      this.trigger = this.querySelector(".subs-modal-trigger");
      this.trigger && this.trigger.addEventListener("click", this.initModal.bind(this))
    }

    disconnectedCallback() {
      this.trigger && this.trigger.removeEventListener("click", this.initModal.bind(this))
    }
  }
  customElements.define('jky-subs-modal', JkySubsModal);
}