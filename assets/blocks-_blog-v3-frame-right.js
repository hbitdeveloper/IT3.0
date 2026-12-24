(function () {
    document.addEventListener('DOMContentLoaded', function () {
        const frameRight = document.querySelector('.blog-v3-frame-right');
        if (frameRight && window.innerWidth > 1023) {
            // 高度获取赋值给父级元素，防止因此元素的绝对定位导致UI溢出 (4rem是底部安全边距)
            frameRight.parentElement.style.minHeight = frameRight.getBoundingClientRect().height / 16 + 4 + 'rem';
        }
        if (Shopify && Shopify.designMode) return;

        // 博客集合页 右侧吸底效果
        const indexRight = document.querySelector('.blog-v3-index-right');
        if (indexRight && window.innerWidth > 1023) {
        // 常量定义
        const CONSTANTS = {
            // 顶部安全边距，用于确保元素不会过于接近页面顶部
            TOP_MARGIN: 156,
            // 底部安全边距，用于确保元素不会过于接近页面底部
            BOTTOM_MARGIN: 64,
            // 对齐阈值，用于判断元素是否已对齐的容差值和平滑过渡效果
            ALIGNMENT_THRESHOLD: 60,
        };

        const parentDOM = indexRight.parentElement;
        const footerDOM = document.querySelector('footer');

        // 缓存DOM查询结果
        let cachedRects = {
            indexRight: null,
            parent: null,
            lastUpdate: 0,
        };

        /**
         * 更新并缓存DOM元素的位置和尺寸信息
         * 使用性能优化:
         * 1. 通过performance.now()获取高精度时间戳
         * 2. 限制更新频率为60fps(约16ms)，避免频繁重复计算
         * 3. 缓存getBoundingClientRect()的结果，减少重排
         *
         * @returns {Object} 包含indexRight和parent元素的位置信息的缓存对象
         */
        const updateCachedRects = () => {
            const now = performance.now();
            // 16ms内不重复更新（约60fps）
            if (now - cachedRects.lastUpdate < 16) return cachedRects;

            // 更新缓存对象，存储最新的元素位置信息
            cachedRects = {
            // 获取右侧区域元素的位置和尺寸
            indexRight: indexRight.getBoundingClientRect(),
            // 获取父容器元素的位置和尺寸
            parent: parentDOM.getBoundingClientRect(),
            // 记录本次更新时间戳
            lastUpdate: now,
            };
            return cachedRects;
        };

        // 检查区域是否需要粘性布局（根据自身高度与视窗高度对比）
        const shouldStickToTop = () => {
            const elementHeight = indexRight.getBoundingClientRect().height;
            // 常规吸顶元素高度的和为146px  设置156保留上部安全边距；64px是底部安全边距
            const viewportHeight = window.innerHeight - CONSTANTS.TOP_MARGIN - CONSTANTS.BOTTOM_MARGIN;
            // 元素高度大于可视高度时，粘性布局
            return elementHeight <= viewportHeight;
        };

        if (shouldStickToTop()) {
            // 启用粘性布局
            indexRight.classList.add('is-sticky');
            return;
        }

        // 获取元素底部距离视窗底部的距离
        const getDistanceFromBottom = (element) => {
            const rect = element.getBoundingClientRect();
            const distance = window.innerHeight - rect.bottom;
            // 添加缓冲区
            return distance > -CONSTANTS.ALIGNMENT_THRESHOLD && distance <= 0 ? 0 : distance;
        };

        // 计算右侧距离的函数
        const calculateRightDistance = () => {
            const rects = updateCachedRects();
            return (document.documentElement.clientWidth - rects.parent.width) / 2;
        };

        // 添加过渡效果的辅助函数
        const addTransition = () => {
            indexRight.classList.add('transitioning');
            // 过渡完成后移除transitioning类
            setTimeout(() => {
            indexRight.classList.remove('transitioning');
            }, 600); // 与CSS transition时间保持一致
        };

        // 设置固定定位
        const setFixedPosition = () => {
            addTransition();
            const rightDistance = calculateRightDistance();
            indexRight.style.setProperty('--right-distance', `${rightDistance}px`);
            indexRight.classList.add('is-fixed');
            indexRight.classList.remove('is-bottom');
        };

        // 设置底部定位
        const setBottomPosition = () => {
            addTransition();
            indexRight.classList.remove('is-fixed');
            indexRight.classList.add('is-bottom');
        };

        // 重置定位
        const resetPosition = () => {
            addTransition();
            indexRight.classList.remove('transitioning','is-sticky', 'is-fixed', 'is-bottom');
        };

        // 使用节流优化滚动事件
        let ticking = false;
        let lastScrollY = window.scrollY;
        let currentState = 'initial'; // 跟踪当前状态，避免重复执行

        // 初始化位置检查函数
        const checkInitialPosition = () => {
            try {
            const currentScrollY = window.scrollY;

            // 1. 检查右侧区域底部边缘是否需要吸底
            if (getDistanceFromBottom(indexRight) === 0) {
                setFixedPosition();
                currentState = 'fixed-bottom';
                return;
            }

            // 2. 检查Footer是否在视窗内，需要设置绝对定位
            if (footerDOM && window.Jackery?.Utils?.isElementInViewport(footerDOM)) {
                setBottomPosition();
                currentState = 'bottom';
                return;
            }

            // 3. 检查滚动高度是否超过右侧区域底部，需要固定定位
            const rects = updateCachedRects();
            const indexRightBottom = rects.indexRight.bottom + CONSTANTS.BOTTOM_MARGIN + window.scrollY;
            if (currentScrollY > indexRightBottom) {
                setFixedPosition();
                currentState = 'fixed-scroll';
                return;
            }

            // 4. 检查是否需要重置定位（与父元素对齐或在父元素上方）
            const indexRightTop = rects.indexRight.top;
            const parentTop = rects.parent.top;
            const isAligned = Math.abs(indexRightTop - parentTop) <= CONSTANTS.ALIGNMENT_THRESHOLD;
            const isAboveParent = currentScrollY < parentTop;

            if (isAligned || isAboveParent) {
                resetPosition();
                currentState = 'reset';
                return;
            }

            // 5. 默认状态保持初始状态
            currentState = 'initial';

            } catch (error) {
            console.warn('初始化位置检查失败:', error);
            }
        };

        // 页面加载完成后立即检查位置
        checkInitialPosition();


        const handleScroll = () => {
            if (!ticking) {
            window.requestAnimationFrame(() => {
                try {
                const currentScrollY = window.scrollY;
                const isScrollingDown = currentScrollY > lastScrollY; // 页面向上滚动（滚动条向下）
                const isScrollingUp = currentScrollY < lastScrollY; // 页面向下滚动（滚动条向上）

                // 根据不同场景设置右侧栏定位状态
                // 状态更新辅助函数
                const updateState = (state, action) => {
                    if (currentState !== state) {
                    action();
                    currentState = state;
                    }
                };

                /**
                 * 检查是否需要重置右侧区域的定位状态
                 * @returns {boolean} 如果需要重置返回true，否则返回false
                 */
                const checkResetCondition = () => {
                    // 获取最新的元素位置信息
                    const rects = updateCachedRects();
                    // 获取右侧区域顶部位置
                    const indexRightTop = rects.indexRight.top;
                    // 获取父容器顶部位置
                    const parentTop = rects.parent.top;

                    // 检查右侧区域是否与父容器顶部对齐（允许一定误差）
                    const isAligned = Math.abs(indexRightTop - parentTop) <= CONSTANTS.ALIGNMENT_THRESHOLD;
                    // 检查页面是否滚动到父容器顶部以上
                    const isAboveParent = window.scrollY < parentTop;
                    // 检查当前状态是否不是重置状态
                    const isNotResetState = !currentState.startsWith('reset');

                    // 如果满足重置条件且当前不是重置状态，则重置定位
                    if ((isAligned || isAboveParent) && isNotResetState) {
                    updateState('reset', resetPosition);
                    return true;
                    }
                    return false;
                };

                // 处理向下滚动的逻辑
                const handleScrollDown = () => {
                    // 右侧区域底部边缘进入视窗时吸底
                    if (getDistanceFromBottom(indexRight) === 0) {
                    updateState('fixed-bottom', setFixedPosition);
                    return;
                    }

                    // Footer进入视窗时设置绝对定位
                    if (footerDOM && window.Jackery?.Utils?.isElementInViewport(footerDOM)) {
                    updateState('bottom', setBottomPosition);
                    return;
                    }

                    // 滚动高度超过右侧区域底部时设置固定定位
                    const rects = updateCachedRects();
                    const indexRightBottom = rects.indexRight.bottom + CONSTANTS.BOTTOM_MARGIN + window.scrollY;
                    if (currentScrollY > indexRightBottom) {
                    updateState('fixed-scroll',setFixedPosition);
                    }
                };

                // 处理向上滚动的逻辑
                const handleScrollUp = () => {
                    // Footer离开视窗时改为固定定位
                    if (
                    footerDOM &&
                    !window.Jackery?.Utils?.isElementInViewport(footerDOM) &&
                    indexRight.classList.contains('is-bottom')
                    ) {
                    updateState('fixed-footer-leave', setFixedPosition);
                    return;
                    }

                    // 检查是否需要重置定位
                    checkResetCondition();
                };

                // 主要的位置更新函数
                const updatePosition = () => {
                    if (isScrollingDown) {
                    handleScrollDown();
                    } else if (isScrollingUp) {
                    handleScrollUp();
                    }
                };

                updatePosition();
                lastScrollY = currentScrollY;
                } catch (error) {
                console.warn('滚动处理失败:', error);
                } finally {
                ticking = false;
                }
            });
            ticking = true;
            }
        };

        // 优化事件监听：添加 { passive: true } 选项提升滚动性能
        window.addEventListener('scroll', handleScroll, { passive: true });

        // 窗口大小改变时重新计算位置和检查高度
        const handleResize = () => {
            try {
            // 清除缓存，强制重新计算
            cachedRects.lastUpdate = 0;

            if (shouldStickToTop()) {
                // 启用粘性布局
                indexRight.classList.add('is-sticky');
                return;
            }

            if (indexRight.classList.contains('is-fixed')) {
                const rightDistance = calculateRightDistance();
                indexRight.style.setProperty('--right-distance', `${rightDistance}px`);
            }

            // 窗口大小改变后重新检查初始位置
            checkInitialPosition();
            } catch (error) {
            console.warn('窗口大小改变处理失败:', error);
            }
        };

        // 使用防抖优化resize事件
        const debouncedHandleResize = debounce(handleResize, 150);
        window.addEventListener('resize', debouncedHandleResize, { passive: true });

        // 清理函数，用于移除事件监听器
        const cleanup = () => {
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', debouncedHandleResize);
        };

        // 在页面卸载时清理事件监听器
        window.addEventListener('beforeunload', cleanup, { once: true });
        }
    });
})();