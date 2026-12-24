if (!customElements.get('jky-animate-title')) {
    customElements.define('jky-animate-title', class JkyAnimateTitle extends HTMLElement {
        constructor() {
            super()
            window.initLazyScript(this, this.init.bind(this))
        }
        init() {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) { // 元素进入视窗,触发动画
                        entry.target.classList.add('title-snippet-show');
                    } else {
                        entry.target.classList.remove('title-snippet-show');
                    }
                });
            });
            observer.observe(this);
        }
    })
}