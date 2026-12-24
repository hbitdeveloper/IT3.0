if(!customElements.get("pictext-cate-mobile")) {
        class PictextCateMobile extends HTMLElement {
            constructor() {
                super();

                setTimeout(() => {
                    this.loadImags(this.querySelector(".v5-pictext-cate-single"))
                }, 3000)
            }
            loadImags(container) {
                if(!container) return
                if(container.hasAttribute("lazy-loded")) return

                const imgs = container.querySelectorAll(".v5-pictext-cate-card_img [data-src]");

                imgs.forEach(img => {
                    img.setAttribute("src", img.getAttribute("data-src"));
                    img.removeAttribute("data-src");
                    img.classList.add("img-loading");
                    img.addEventListener("load", () => {
                        img.classList.add("img-loaded");
                        img.parentElement.classList.add("img-inited");
                    });
                })

                container.setAttribute("lazy-loded", "")
            }
        }
    
        customElements.define('pictext-cate-mobile', PictextCateMobile);
    }