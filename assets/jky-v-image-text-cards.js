if (!customElements.get("jky-v-image-text-cards")) {
  class JkyVImageTextCards extends HTMLElement {
    constructor() {
      super();
      this.isExpanded = false;
      this.currentFilter = 'all';
      this.instanceId = Math.random().toString(36).substr(2, 9);
    }

    connectedCallback() {
      this.init();
    }

    init() {
      this.setupUniqueIds();
      this.copyDataCountryToCardItems();
      this.setupViewMoreButton();
      this.setupCountryFilter();
      this.setupCardClickEvents();
      this.applyFilter(false);
    }

    copyDataCountryToCardItems() {
      const allCards = this.querySelectorAll('.card-item');
      allCards.forEach(card => {
        const itemBox = card.querySelector('.item-box');
        if (itemBox) {
          const dataCountry = itemBox.getAttribute('data-country');
          if (dataCountry) {
            card.setAttribute('data-country', dataCountry);
          }
        }
      });
    }

    setupUniqueIds() {
      // 为当前实例的所有元素添加唯一ID并保存引用
      const elementSelectors = {
        'country-filter-trigger': '#country-filter-trigger',
        'selected-country': '#selected-country',
        'dropdown-arrow': '#dropdown-arrow',
        'country-filter-options': '#country-filter-options',
        'cards-container': '#cards-container',
        'empty-state': '#empty-state',
        'view-more-btn': '#view-more-btn',
        'btn-text': '#btn-text',
        'view-more-arrow': '#view-more-arrow'
      };

      this.elements = {};

      // 查找元素、修改ID并保存引用
      Object.keys(elementSelectors).forEach(key => {
        const element = this.querySelector(elementSelectors[key]);
        if (element) {
          element.id = `${key}-${this.instanceId}`;
          this.elements[key] = element;
        }
      });
    }

    setupViewMoreButton() {
      const viewMoreBtn = this.elements['view-more-btn'];
      const btnText = this.elements['btn-text'];
      const arrow = this.elements['view-more-arrow'];

      if (!viewMoreBtn) return;

      const viewMoreText = this.getAttribute('view-more-text') || 'View More';
      const viewLessText = this.getAttribute('view-less-text') || 'View Less';

      viewMoreBtn.addEventListener('click', () => {
        this.toggleViewMore(btnText, arrow, viewMoreText, viewLessText);
      });
    }

    // 设置卡片点击事件
    setupCardClickEvents() {
      const cardItems = this.querySelectorAll('.card-item');

      cardItems.forEach(cardItem => {
        const itemBox = cardItem.querySelector('.item-box');
        if (itemBox) {
          itemBox.addEventListener('click', (e) => {
            // 如果点击的是按钮，不处理卡片点击事件
            if (e.target.closest('jds-button')) {
              return;
            }

            this.handleCardClick(itemBox);
          });

          // 设置按钮点击事件
          const buttonElement = itemBox.querySelector('jds-button');
          if (buttonElement) {
            buttonElement.addEventListener('click', (e) => {
              e.stopPropagation(); // 阻止事件冒泡到卡片点击事件
              this.handleButtonClick(itemBox, buttonElement);
            });
          }
        }
      });
    }

    // 处理卡片点击事件
    handleCardClick(cardElement) {
      // 获取卡片文本信息
      const cardText = this.getCardTextInfo(cardElement);

      // 获取跳转链接
      const linkUrl = cardElement.getAttribute('href') || '无链接';

      // 获取按钮文本
      const buttonElement = cardElement.querySelector('jds-button');
      const buttonText = buttonElement ? buttonElement.textContent.trim() : '无按钮';

      // 获取当前高亮的导航项文本
      const textInfo = this.getTextInfo(cardText);
      const cardParmas = {
        module: textInfo.activeNavigationText,
        position: cardText,
        button_name: buttonText,
        link: linkUrl
      }
      gaPushDataLayer('csr_page_user_clicks', cardParmas);
    }

    // 处理按钮点击事件
    handleButtonClick(cardElement, buttonElement) {
      // 获取卡片文本信息
      const cardText = this.getCardTextInfo(cardElement);

      // 获取跳转链接
      const linkUrl = cardElement.getAttribute('href') || '无链接';

      // 获取按钮文本
      const buttonText = buttonElement ? buttonElement.textContent.trim() : '无按钮';

      // 获取当前高亮的导航项文本
      const textInfo = this.getTextInfo(cardText);
      const buttonParams = {
        module: textInfo.activeNavigationText,
        position: cardText,
        button_name: buttonText,
        link: linkUrl,
      }

      gaPushDataLayer('csr_page_user_clicks', buttonParams);
    }

    // 获取卡片文本信息
    getCardTextInfo(cardElement) {
      // 优先获取主标题
      const headingElement = cardElement.querySelector('.blocks-content-heading');
      if (headingElement) {
        // 检查PC端和移动端的文本
        const pcText = headingElement.querySelector('.hidden.lg\\:line-clamp-2, .lg\\:line-clamp-2.hidden');
        const mbText = headingElement.querySelector('.block.lg\\:hidden');

        if (window.innerWidth >= 1024 && pcText) {
          return pcText.textContent.trim();
        } else if (window.innerWidth < 1024 && mbText) {
          return mbText.textContent.trim();
        } else if (pcText) {
          return pcText.textContent.trim();
        } else if (mbText) {
          return mbText.textContent.trim();
        }
      }

      // 如果没有主标题，获取副标题
      const subheadingElement = cardElement.querySelector('.blocks-content-subheading');
      if (subheadingElement) {
        const pcText = subheadingElement.querySelector('.hidden.lg\\:line-clamp-4');
        const mbText = subheadingElement.querySelector('.block.lg\\:hidden');

        if (window.innerWidth >= 1024 && pcText) {
          return pcText.textContent.trim();
        } else if (window.innerWidth < 1024 && mbText) {
          return mbText.textContent.trim();
        } else if (pcText) {
          return pcText.textContent.trim();
        } else if (mbText) {
          return mbText.textContent.trim();
        }
      }

      return '无文本';
    }

    // 通用方法：获取当前文本和高亮导航项文本
    getTextInfo(currentText) {
      // 获取祖先section中的active导航项文本
      let activeNavigationText = '';
      const ancestorSection = this.closest('section');
      if (ancestorSection && ancestorSection.classList.contains('section-v-tabs-sections')) {
        const activeNavItem = ancestorSection.querySelector('.blocks-tabs-navigation .navigation-item.active');
        if (activeNavItem) {
          activeNavigationText = activeNavItem.textContent.trim();
        }
      }

      return {
        currentText: currentText,
        activeNavigationText: activeNavigationText
      };
    }

    toggleViewMore(btnText, arrow, viewMoreText, viewLessText) {
      // 获取当前按钮文本
      const currentButtonText = btnText.textContent.trim();

      // 使用通用方法获取文本信息
      const textInfo = this.getTextInfo(currentButtonText);

      const gaViewParams = {
        module: textInfo.activeNavigationText,
        position: 'Toggle',
        button_name: textInfo.currentText
      }
      gaPushDataLayer('csr_page_user_clicks', gaViewParams);

      const hiddenCards = this.querySelectorAll('.card-item.hidden-card');

      if (!this.isExpanded) {
        // 展开：显示所有隐藏的卡片（考虑筛选条件）
        hiddenCards.forEach(card => {
          const cardCountry = card.getAttribute('data-country');
          if (this.shouldShowCard(cardCountry)) {
            card.classList.remove('hidden-by-view-more');
            card.classList.remove('hidden-card');
          }
        });

        btnText.textContent = viewLessText;
        arrow.style.transform = 'rotate(180deg)';
        this.isExpanded = true;
      } else {
        // 收起：先设置状态，再重新应用筛选逻辑，只显示前3个符合条件的卡片
        this.isExpanded = false;
        this.applyFilter(true);

        btnText.textContent = viewMoreText;
        arrow.style.transform = 'rotate(0deg)';
      }

      this.calculateAndDispatchHeight();
    }
    setupCountryFilter() {
      const trigger = this.elements['country-filter-trigger'];
      const options = this.elements['country-filter-options'];
      const selectedCountry = this.elements['selected-country'];
      const dropdownArrow = this.elements['dropdown-arrow'];

      if (!trigger || !options) return;

      // 初始化默认选中状态（all选项）
      this.initializeDefaultSelection(options);

      // 点击触发器切换下拉菜单
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleDropdown(options, dropdownArrow);
      });

      // 点击选项
      options.addEventListener('click', (e) => {
        const option = e.target.closest('li');
        if (option) {
          const value = option.getAttribute('data-value');
          const text = option.querySelector('span').textContent;
          this.selectCountry(value, text, selectedCountry, options, dropdownArrow);
        }
      });

      // 点击外部关闭下拉菜单
      document.addEventListener('click', (e) => {
        if (!this.contains(e.target)) {
          this.closeDropdown(options, dropdownArrow);
        }
      });
    }

    initializeDefaultSelection(options) {
      // 设置默认选中状态（all选项）
      options.querySelectorAll('li').forEach(li => {
        const checkIcon = li.querySelector('.check-icon');
        if (li.getAttribute('data-value') === this.currentFilter) {
          this.setOptionSelected(li, true);
        } else {
          this.setOptionSelected(li, false);
        }
      });
    }

    toggleDropdown(options, arrow) {
      const isHidden = options.classList.contains('hidden');
      if (isHidden) {
        options.classList.remove('hidden');
        arrow.style.transform = 'rotate(180deg)';
      } else {
        options.classList.add('hidden');
        arrow.style.transform = 'rotate(0deg)';
      }
    }

    closeDropdown(options, arrow) {
      options.classList.add('hidden');
      arrow.style.transform = 'rotate(0deg)';
    }

    selectCountry(value, text, selectedCountry, options, arrow) {
      // 使用通用方法获取文本信息
      const textInfo = this.getTextInfo(text);

      const selectParam = {
        module: textInfo.activeNavigationText,
        position: 'Filter',
        button_name: textInfo.currentText
      }
      gaPushDataLayer('csr_page_user_clicks', selectParam);

      // 更新选中状态
      this.currentFilter = value;
      selectedCountry.textContent = text;

      // 重置 View More 按钮状态
      this.resetViewMoreButton();

      // 更新选项的选中状态
      options.querySelectorAll('li').forEach(li => {
        const isSelected = li.getAttribute('data-value') === value;
        this.setOptionSelected(li, isSelected);
      });

      // 关闭下拉菜单
      this.closeDropdown(options, arrow);

      // 应用筛选
      this.applyFilter(true);
    }

    /**
     * 设置选项的选中状态
     * @param {HTMLElement} optionElement - 选项元素
     * @param {boolean} isSelected - 是否选中
     */
    setOptionSelected(optionElement, isSelected) {
      const checkIcon = optionElement.querySelector('.check-icon');

      if (isSelected) {
        // 选中状态：显示勾选图标，添加选中样式
        checkIcon.classList.remove('hidden');
        optionElement.classList.add('option-selected');
        optionElement.setAttribute('aria-selected', 'true');
      } else {
        // 未选中状态：隐藏勾选图标，移除选中样式
        checkIcon.classList.add('hidden');
        optionElement.classList.remove('option-selected');
        optionElement.setAttribute('aria-selected', 'false');
      }
    }

    shouldShowCard(cardCountry) {
      if (this.currentFilter === 'all') return true;
      if (!cardCountry) return false;
      return cardCountry === this.currentFilter ||
        (this.currentFilter === 'global' && cardCountry.includes('global'));
    }

    applyFilter(bool) {
      const allCards = this.querySelectorAll('.card-item');
      let totalVisibleCount = 0;
      let displayedCount = 0;
      allCards.forEach((card, index) => {
        const cardCountry = card.getAttribute('data-country');
        const shouldShow = this.shouldShowCard(cardCountry);

        if (shouldShow) {
          card.classList.remove('filter-hidden');
          totalVisibleCount++;

          // 如果是展开状态，显示所有符合条件的卡片
          // 如果是收起状态，只显示前3个符合条件的卡片
          if (this.isExpanded || displayedCount < 3) {
            card.classList.remove('hidden-card');
            card.classList.remove('hidden-by-view-more');
            displayedCount++;
          } else {
            card.classList.add('hidden-card');
            card.classList.add('hidden-by-view-more');
          }
        } else {
          card.classList.add('filter-hidden');
          card.classList.add('hidden-card');
        }
      });
      // 更新View More按钮的显示状态
      this.updateViewMoreButton(totalVisibleCount);
      // 显示或隐藏缺省内容
      this.toggleEmptyState(totalVisibleCount === 0);

      bool && this.calculateAndDispatchHeight();
    }

    toggleEmptyState(shouldShow) {
      // 使用保存的元素引用，因为ID已经被修改为唯一ID
      const emptyState = this.elements['empty-state']; // 使用保存的引用
      const cardsContainer = this.elements['cards-container']; // 使用保存的引用

      if (emptyState && cardsContainer) {
        if (shouldShow) {
          // 动态插入图片和文本内容
          this.populateEmptyStateContent(emptyState);

          emptyState.classList.remove('hidden');
          cardsContainer.style.display = 'none';
        } else {
          emptyState.classList.add('hidden');
          cardsContainer.style.display = 'flex';
        }
      } else {

        // 如果元素缺失，尝试重新初始化元素引用
        if (!emptyState || !cardsContainer) {
          setTimeout(() => {
            // 重新运行setupUniqueIds来获取元素引用
            this.setupUniqueIds();
            const retryEmptyState = this.elements['empty-state'];
            const retryCardsContainer = this.elements['cards-container'];
            if (retryEmptyState && retryCardsContainer) {
              if (shouldShow) {
                retryEmptyState.classList.remove('hidden');
                retryCardsContainer.style.display = 'none';
              } else {
                retryEmptyState.classList.add('hidden');
                retryCardsContainer.style.display = 'flex';
              }
            } else {
            }
          }, 100);
        }
      }
    }

    updateViewMoreButton(visibleCount) {
      const viewMoreBtn = this.elements['view-more-btn'];
      if (viewMoreBtn) {
        const btnContainer = viewMoreBtn.parentElement;
        if (visibleCount > 3) {
          btnContainer.style.display = 'flex';
        } else {
          btnContainer.style.display = 'none';
          // 如果没有足够的卡片，重置展开状态
          this.isExpanded = false;
        }
      }
    }

    resetViewMoreButton() {
      // 重置展开状态
      this.isExpanded = false;

      // 重置按钮文本和箭头
      const btnText = this.elements['btn-text'];
      const arrow = this.elements['view-more-arrow'];
      const viewMoreText = this.getAttribute('view-more-text') || 'View More';

      if (btnText) {
        btnText.textContent = viewMoreText;
      }

      if (arrow) {
        arrow.style.transform = 'rotate(0deg)';
      }
    }

    populateEmptyStateContent(emptyState) {
      const imgUrl = emptyState.getAttribute('data-img-url');
      const textContent = emptyState.getAttribute('data-text');

      const imageContainer = emptyState.querySelector('#empty-state-image-container');
      const textContainer = emptyState.querySelector('#empty-state-text-container');

      // 清空容器内容
      if (imageContainer) imageContainer.innerHTML = '';
      if (textContainer) textContainer.innerHTML = '';

      // 动态插入图片
      if (imgUrl && imgUrl.trim() !== '' && imgUrl !== 'csr.no_things_img' && imageContainer) {
        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = 'No content available';

        // 使用内联样式替代 Tailwind 类名，根据屏幕尺寸设置不同样式
        const isLargeScreen = window.innerWidth >= 1024;
        img.style.cssText = `
            width: ${isLargeScreen ? '21rem' : '18.75rem'};
            height: ${isLargeScreen ? '14rem' : '12.5rem'};
            object-fit: contain;
          `;

        // 监听窗口大小变化，动态调整样式
        const handleResize = () => {
          const isLarge = window.innerWidth >= 1024;
          img.style.width = isLarge ? '21rem' : '18.75rem';
          img.style.height = isLarge ? '14rem' : '12.5rem';
        };
        window.addEventListener('resize', handleResize);

        // 添加加载错误处理
        img.onerror = function () {
          this.style.display = 'none';
        };

        imageContainer.appendChild(img);
      }

      // 动态插入文本
      if (textContent && textContent.trim() !== '' && textContent !== 'csr.no_things_text' && textContainer) {
        const p = document.createElement('p');
        p.className = 'text-gray-500 text-center text-[1rem] leading-[1.5]';
        p.textContent = textContent;
        textContainer.appendChild(p);
      }
    }

    calculateAndDispatchHeight() {
      // 计算当前组件的高度
      const componentHeight = this.offsetHeight;

      // 派发事件
      const heightUpdateEvent = new CustomEvent('tabChildUpdateHeight', {
        detail: { height: componentHeight }
      });
      document.dispatchEvent(heightUpdateEvent);
    }
  }
  customElements.define('jky-v-image-text-cards', JkyVImageTextCards);
}
