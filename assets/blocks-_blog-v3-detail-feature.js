if (!customElements.get("jky-blog-v3-detail-feature")) {
    class JkyBlogV3DetailFeature extends HTMLElement {
        constructor() {
            super()
            this.tabItems = this.querySelectorAll('.blog-detail-feature-tab-item') || []
            this.contents = this.querySelectorAll('.blog-detail-feature-tab-content') || []
            this.activeTab = this.querySelector('.blog-detail-feature-tab-item.active') || null
            this.title = this.getAttribute('data-title')
            this.initEvent()
        }
        initEvent() {
            this.tabItems.forEach(item => item.addEventListener('click', this.handleTabClick.bind(this)))
            gaPushDataLayer('blogs_collection_user_clicks', { module: this.title, position: this.activeTab?.textContent })
        }
        // Tab点击
        handleTabClick(e) {
            const { target } = e
            if (target.classList.contains('active')) return;
            this.tabItems.forEach(item => item.classList.remove('active'))
            this.contents.forEach(content => content.classList.remove('active'))
            target.classList.add('active')
            gaPushDataLayer('blogs_collection_user_clicks', { module: this.title, position: target?.textContent })
            const tabName = target.getAttribute('data-tab');
            const activeContent = this.querySelector(`.blog-detail-feature-tab-content[data-tab="${tabName}"]`);
            if (activeContent) {
                activeContent.classList.add('active');
            }
        }
    }

    customElements.define('jky-blog-v3-detail-feature', JkyBlogV3DetailFeature);
}