(function() {
  if (window.__jkyPdpSpecialNotice) {
    window.__jkyPdpSpecialNotice.initAll();
    return;
  }

  const roots = new Set();
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visibilityBound = false;

  function isVisible(root) {
    if (!root) return false;
    if (document.visibilityState === 'hidden') return false;
    return root.dataset.noticeVisible !== 'false';
  }

  function initRoot(root) {
    if (!root || root.dataset.noticeInitialized === 'true') return;

    const track = root.querySelector('[data-notice-marquee]');
    const firstText = root.querySelector('[data-notice-text]');

    if (!track || !firstText) return;

    const state = {
      resizeTimer: null,
      lastTextWidth: 0,
      lastContainerWidth: 0,
      isAnimating: false,
      rafId: 0,
      lastTimestamp: 0,
      positionX: 0,
      observer: null,
      visibilityObserver: null
    };

    const getCloneText = function() {
      return track.querySelector('[data-notice-clone]');
    };

    const removeCloneText = function() {
      const cloneText = getCloneText();
      if (cloneText) cloneText.remove();
    };

    const ensureCloneText = function() {
      let cloneText = getCloneText();
      if (cloneText) return cloneText;

      cloneText = firstText.cloneNode(true);
      cloneText.removeAttribute('data-notice-text');
      cloneText.setAttribute('data-notice-clone', '');
      cloneText.setAttribute('aria-hidden', 'true');
      track.appendChild(cloneText);

      return cloneText;
    };

    const stop = function() {
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }

      state.lastTimestamp = 0;
      state.positionX = 0;
      track.style.transform = 'translate3d(0, 0, 0)';
      removeCloneText();
      state.isAnimating = false;
    };

    const start = function() {
      const container = track.parentElement;

      if (!container || !isVisible(root)) {
        stop();
        return;
      }

      const textWidth = firstText.getBoundingClientRect().width;
      const containerWidth = container.getBoundingClientRect().width;

      if (
        motionQuery.matches ||
        !textWidth ||
        !containerWidth ||
        textWidth <= containerWidth
      ) {
        stop();
        state.lastTextWidth = textWidth;
        state.lastContainerWidth = containerWidth;
        return;
      }

      if (
        state.isAnimating &&
        state.lastTextWidth === textWidth &&
        state.lastContainerWidth === containerWidth
      ) {
        return;
      }

      stop();
      const cloneText = ensureCloneText();

      track.style.transform = 'translate3d(0, 0, 0)';

      const loopWidth = cloneText.getBoundingClientRect().left - firstText.getBoundingClientRect().left;

      state.lastTextWidth = textWidth;
      state.lastContainerWidth = containerWidth;
      state.positionX = 0;
      state.lastTimestamp = 0;

      if (!loopWidth) {
        stop();
        return;
      }

      const speed = 60;

      const tick = function(timestamp) {
        if (!state.isAnimating || !isVisible(root)) {
          stop();
          return;
        }

        if (!state.lastTimestamp) {
          state.lastTimestamp = timestamp;
        }

        const delta = timestamp - state.lastTimestamp;
        state.lastTimestamp = timestamp;
        state.positionX -= speed * (delta / 1000);

        if (state.positionX <= -loopWidth) {
          state.positionX = -((-state.positionX) % loopWidth);
        }

        track.style.transform = 'translate3d(' + state.positionX + 'px, 0, 0)';
        state.rafId = window.requestAnimationFrame(tick);
      };

      state.isAnimating = true;
      state.rafId = window.requestAnimationFrame(tick);
    };

    const schedule = function() {
      window.clearTimeout(state.resizeTimer);
      state.resizeTimer = window.setTimeout(start, 150);
    };

    const init = function() {
      window.requestAnimationFrame(start);
    };

    if (document.fonts && document.fonts.status === 'loading') {
      document.fonts.ready.then(init).catch(init);
    } else {
      init();
    }

    if ('ResizeObserver' in window && track.parentElement) {
      state.observer = new ResizeObserver(schedule);
      state.observer.observe(track.parentElement);
    } else if (!window.__jkyPdpSpecialNoticeWindowResizeBound) {
      window.addEventListener('resize', function() {
        window.__jkyPdpSpecialNotice.initAll();
      });
      window.__jkyPdpSpecialNoticeWindowResizeBound = true;
    }

    if ('IntersectionObserver' in window) {
      state.visibilityObserver = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          root.dataset.noticeVisible = entry.isIntersecting ? 'true' : 'false';

          if (entry.isIntersecting) {
            schedule();
          } else {
            stop();
          }
        });
      }, {
        rootMargin: '100px 0px'
      });

      state.visibilityObserver.observe(root);
    } else {
      root.dataset.noticeVisible = 'true';
    }

    root.__noticeStart = start;
    root.__noticeStop = stop;
    root.__noticeSchedule = schedule;
    root.__noticeState = state;
    root.dataset.noticeInitialized = 'true';
    roots.add(root);
  }

  function initAll(scope) {
    const target = scope && scope.querySelectorAll ? scope : document;
    const noticeRoots = target.querySelectorAll('[data-notice-root]');

    noticeRoots.forEach(function(root) {
      initRoot(root);
    });
  }

  function handleVisibilityChange() {
    roots.forEach(function(root) {
      if (document.visibilityState === 'hidden') {
        if (typeof root.__noticeStop === 'function') {
          root.__noticeStop();
        }
        return;
      }

      if (typeof root.__noticeSchedule === 'function') {
        root.__noticeSchedule();
      }
    });
  }

  window.__jkyPdpSpecialNotice = {
    initAll: initAll
  };

  if (!visibilityBound) {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = true;
  }

  document.addEventListener('shopify:section:load', function(event) {
    initAll(event.target);
  });

  document.addEventListener('shopify:block:select', function(event) {
    initAll(event.target);
  });

  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', handleVisibilityChange);
  } else if (motionQuery.addListener) {
    motionQuery.addListener(handleVisibilityChange);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      initAll();
    }, { once: true });
  } else {
    initAll();
  }
})();