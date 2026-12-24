if (!customElements.get("jky-shop-category-item")) {
    class JkyShopCategoryItem extends HTMLElement {
        constructor() {
        super();
        this.init();
        }

        init() {
        this.bindEvents();
        }

        bindEvents() {
        // 直接在自定义元素上添加点击事件，因为 shop-category-item 类在当前元素上
        this.addEventListener('click', () => {
            const categoryName = this.querySelector('.live-category-name').textContent.trim();
            const params = {
            position: categoryName,
            module: this.getPreviousSiblingHeadingText('.live-shop-category')
            ? this.getPreviousSiblingHeadingText('.live-shop-category')
            : 'ShopByCategory'
            }
            gaPushDataLayer('livestream_page_user_clicks', params)
        })
        }

        // 引用utils中的通用方法：获取前一个兄弟节点的标题文本
        getPreviousSiblingHeadingText(sectionClassName) {
        return window.Jackery.Utils.getPreviousSiblingHeadingText(this, sectionClassName);
        }
    }

    customElements.define('jky-shop-category-item', JkyShopCategoryItem);
}