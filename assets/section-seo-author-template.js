/**
 * 初始化作者页普通文章的分批展示，并兼容 Shopify Theme Editor 动态重载。
 * 精选文章不参与此逻辑，始终由 Liquid 完整渲染。
 */
(() => {
  // 每个作者 section 独立初始化，并兼容主题编辑器重复挂载。
  const initAuthorSection = (root) => {
    if (!root || root.dataset.authorInitialized === 'true') return;
    root.dataset.authorInitialized = 'true';

    // 按固定批次展开列表，不改变 URL，也不移动用户当前阅读位置。
    const cards = Array.from(root.querySelectorAll('[data-author-article-card]'));
    const loadMoreButton = root.querySelector('[data-author-load-more]');
    if (!cards.length || !loadMoreButton) return;

    const loadMoreContainer = loadMoreButton.closest('.seo-author-load-more');
    const perLoad = Math.max(1, Number(loadMoreButton.dataset.perLoad) || cards.length);
    let visibleCount = Math.min(perLoad, cards.length);

    const renderVisibleCards = () => {
      cards.forEach((card, cardIndex) => {
        card.hidden = cardIndex >= visibleCount;
      });

      if (loadMoreContainer) {
        loadMoreContainer.hidden = !cards.some((card) => card.hidden);
      }
    };

    loadMoreButton.addEventListener('click', () => {
      const firstNewCard = cards[visibleCount];
      visibleCount = Math.min(visibleCount + perLoad, cards.length);
      renderVisibleCards();

      if (loadMoreContainer?.hidden) {
        firstNewCard?.querySelector('a')?.focus({ preventScroll: true });
      }
    });

    renderVisibleCards();
  };

  // 同时覆盖首次 DOM 加载与 Shopify Theme Editor 的 section:load 事件。
  const initAuthorSections = (scope = document) => {
    if (scope.matches?.('[data-seo-author-root]')) initAuthorSection(scope);
    scope.querySelectorAll?.('[data-seo-author-root]').forEach(initAuthorSection);
  };

  if (document.readyState !== 'loading') initAuthorSections();
  else document.addEventListener('DOMContentLoaded', () => initAuthorSections(), { once: true });

  document.addEventListener('shopify:section:load', (event) => {
    initAuthorSections(event.target);
  });
})();
