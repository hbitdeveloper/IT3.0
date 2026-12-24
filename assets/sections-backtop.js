document.addEventListener('DOMContentLoaded', () => {
    const backTopIcon = document.querySelector('#back-top-icon');
    if (!backTopIcon) return;

    const threshold = 600;
    window.goBackTopStatus = false;

    // 1. 处理显示/隐藏逻辑 (使用 scroll 监听)
    // 提示：如果对性能要求极高，可以考虑使用 IntersectionObserver 监听顶部一个占位元素
    window.addEventListener('scroll', () => {
        if (window.scrollY > threshold) {
            backTopIcon.style.display = 'block';
        } else {
            backTopIcon.style.display = 'none';
        }
    }, { passive: true });

    // 2. 处理点击回到顶部 (使用原生 scrollTo)
    backTopIcon.onclick = (e) => {
        e.preventDefault();
        window.goBackTopStatus = true;

        // 原生平滑滚动
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });

        // 模拟 jQuery animate 的回调：监听滚动结束
        // 现代浏览器可以直接通过 scrollend 事件处理
        const onScrollEnd = () => {
            if (window.scrollY === 0) {
                window.goBackTopStatus = false;
                window.removeEventListener('scrollend', onScrollEnd);
            }
        };

        if ('onscrollend' in window) {
            window.addEventListener('scrollend', onScrollEnd);
        } else {
            // 兼容老版本浏览器
            setTimeout(() => { window.goBackTopStatus = false; }, 500);
        }
    };
});