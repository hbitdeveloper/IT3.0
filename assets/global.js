/**
 * 自定义组件
 */
if(!customElements.get("viewport-video")) {
  class ViewportVideo extends HTMLElement {
      constructor() {
        super();
        this.isMobile = window.innerWidth < 1024;
      }
      connectedCallback() {
        setTimeout(() => {
          this.init()
        }, 20);
      }
      init() {

        this.need_observe = this.hasAttribute("data-observer");
        this.pauseAllDOM = this.getAttribute("data-pause-all-dom") || 'body'
        this.type = this.getAttribute("data-type")

        // 播放按钮
        this.playBtn = this.querySelector(".video-play-btn");
        // 重播按钮
        this.replayBtn = this.querySelector(".video-replay-btn")
        // 开启声音按钮
        this.turnOnBtn = this.querySelector(".video-turn-on-btn")
        // 关闭声音按钮
        this.turnOffBtn = this.querySelector(".video-turn-off-btn")
        // 暂停按钮
        this.turnPauseBtn = this.querySelector(".video-turn-pause-btn")
        // 继续播放按钮
        this.turnPlayBtn = this.querySelector(".video-turn-play-btn")

        // 播放完成事件
        this.videoEndedPlayEvent = this.videoEndedPlayEvent.bind(this)

        this.initObserver();
      }
      initObserver() {
          if("IntersectionObserver" in window) {
              this.observer = new IntersectionObserver(entries => {
                  entries.forEach(entry => {
                      if(!isElementVisible(this)) return
                      if(entry.isIntersecting) {
                          if(this.loaded) {
                            this.hasAttribute("data-observer") && this.play();
                          } else {
                              this.loadContent()
                              this.hasAttribute("data-observer") && setTimeout(() => {
                                  this.play();
                                  this.togglePlayButton('hidden');
                              })
                          }
                          !this.hasAttribute("data-observer") && this.observer.unobserve(entry.target);
                          !this.hasAttribute("data-observer") && this.observer.disconnect();
                      } else {
                          if(this.loaded && this.hasAttribute("data-observer")) { this.pause(); }
                      }
                  })
              }, {
                  threshold: 0
              })
              this.observer.observe(this);
          } else {
              this.loadContent();
          }
      }
      loadContent() {
        if (!this.getAttribute("loaded") || this.getAttribute("loaded") === "false") {
          const currVideo = this.querySelector("video");
          if (currVideo) {
            this.setAttribute("loaded", true);
            this.loaded = true;
            this.loop = this.hasAttribute("loop");

            this.deferredElement = currVideo;
            this.isAutoplay = currVideo.hasAttribute("autoplay") || currVideo.getAttribute("autoplay") === "true";

            this.setPoster();
            this.initVideoControls(this.deferredElement);

            // 尝试静音并播放以满足浏览器自动播放策略
            if (this.isAutoplay) {
              this.deferredElement.muted = true;
              const playPromise = this.deferredElement.play();
              if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(err => console.warn("viewport-video: Autoplay 被阻止", err));
              }
            }

            // 标记可播放状态（首次加载时）
            this.deferredElement.addEventListener("loadeddata", () => {
              this.playable = true;
            }, { once: true });

            // 触发资源加载
            try {
              this.deferredElement.load();
            } catch (e) {
              console.warn("viewport-video: video.load() 调用失败", e);
            }
          } else {
            const template = this.querySelector("template");
            if (template && template.content && template.content.firstElementChild) {
              const content = document.createElement("div");
              content.appendChild(template.content.firstElementChild.cloneNode(true));
              this.setAttribute("loaded", true);
              this.loaded = true;
              this.loop = this.hasAttribute("loop");
              const deferredElement = this.deferredElement = this.appendChild(content.querySelector("video"));
              const isAutoplay = this.isAutoplay = deferredElement.getAttribute("autoplay");
              this.setPoster()
              deferredElement.onloadeddata = () => {
                // this.hasAttribute("controls") && this.removePlaceholder();
                if(isAutoplay) {
                    deferredElement.muted = true;
                    deferredElement.play().catch(error => {
                        console.warn("viewport-video: Autoplay failed:", error);
                    })
                }
                this.initVideoControls(deferredElement);
              }
              deferredElement.load();
            }
          }
        }
      }
      initVideoControls(video) {
          this.playBtn && this.playBtn.addEventListener("click", () => {
              if(video.paused) {
                  this.play();
                  // this.classList.add("is-playing");
                  // this.classList.remove("is-paused");
              } else {
                  this.pause();
                  // this.classList.remove("is-playing");
                  // this.classList.add("is-paused");
              }
          })
          // 监听视频播放完成事件（非 Banner + loop不循环 ）
          !this.loop && this.type !== 'banner' && video.addEventListener("ended", () => {
              // this.classList.remove("is-playing");
              // this.classList.add("is-paused");
              this.togglePlayButton('show');
          })
          // 禁止右键下载
          video.addEventListener('contextmenu', (e) => e.preventDefault())
          video.addEventListener("canplay", () => { this.playable = true; })
          video.addEventListener("play", () => {
            this.togglePlayButton('hidden')
            this.pauseAll()
          })
          video.addEventListener("pause", () => {
            this.hasAttribute("controls") && this.togglePlayButton('show')
          })

          // 重播按钮
          this.replayBtn && this.replayBtn.addEventListener("click", () => {
            this.deferredElement.currentTime = 0
            this.play()
          })

          // 开启声音按钮
          this.turnOnBtn && this.turnOnBtn.addEventListener("click", () => {
            this.deferredElement.muted = !this.deferredElement.muted
            this.turnOnBtn.style.display = "none"
            this.turnOffBtn.style.display = "block"
          })

          // 关闭声音按钮
          this.turnOffBtn && this.turnOffBtn.addEventListener("click", () => {
            this.deferredElement.muted = !this.deferredElement.muted
            this.turnOnBtn.style.display = "block"
            this.turnOffBtn.style.display = "none"
          })

          // 暂停按钮
          this.turnPauseBtn && this.turnPauseBtn.addEventListener("click", () => {
            this.pause()
            this.turnPauseBtn.style.display = "none"
            this.turnPlayBtn.style.display = "block"
          })

          // 继续播放按钮
          this.turnPlayBtn && this.turnPlayBtn.addEventListener("click", () => {
            this.play()
            this.turnPauseBtn.style.display = "block"
            this.turnPlayBtn.style.display = "none"
          })
      }
      setPoster() {
          const placeholder = this.querySelector(".video-placeholder");
          if(placeholder) {
              const url = placeholder.getAttribute("url");
              !this.isAutoplay && url && this.deferredElement.setAttribute("poster", url);
          }
      }
      removePlaceholder() {
          const placeholder = this.querySelector(".video-placeholder");
          placeholder && (placeholder.style.display = "none");
      }
      togglePlayButton(toggle = 'hidden') {
          if(toggle === 'show') {
              this.playBtn && (this.playBtn.style.display = 'block');
              // 隐藏 静音按钮 + 暂停按钮
              this.turnOnBtn && (this.turnOnBtn.parentElement.style.display = 'none')
              this.turnPauseBtn && (this.turnPauseBtn.parentElement.style.display = 'none')
          } else {
              this.playBtn && (this.playBtn.style.display = 'none');
              this.removePlaceholder();
              // 显示 静音按钮 + 暂停按钮
              this.turnOnBtn && (this.turnOnBtn.parentElement.style.display = 'block')
              this.turnPauseBtn && (this.turnPauseBtn.parentElement.style.display = 'block')
          }
      }
      play() {
        // 统一播放逻辑
        const doPlay = () => {
          if (!this.deferredElement) return;
          this.deferredElement.play();
          this.replayBtn && (this.replayBtn.style.display = 'none');
          this.deferredElement.addEventListener('ended', this.videoEndedPlayEvent, { once: true });
        };

        if (!this.deferredElement) {
          this.setAttribute('loaded', 'false');
          this.loadContent();
          // 加载完成后播放，失败也继续尝试
          setTimeout(doPlay, 100);
        } else {
          doPlay();
        }
      }
      pause() {
        // 如果 deferredElement 未初始化，直接返回
        if (!this.deferredElement) return;

        setTimeout(() => {
          this.deferredElement.pause();

          // 移出视频播放完成事件
          this.deferredElement.removeEventListener('ended', this.videoEndedPlayEvent)
        }, 20);
      }
      // 视频播放完成事件
      videoEndedPlayEvent() {
        // 显示 重播按钮
        this.replayBtn && (this.replayBtn.style.display = 'block')
      }
      pauseAll(dom = document.querySelector(this.pauseAllDOM)) {
          const that = this
          const videos = dom.querySelectorAll("viewport-video");
          const youtubes = dom.querySelectorAll("viewport-youtube");

          videos.forEach(video => {
            if(!video.loaded) return
            if(video?.querySelector("video source")?.getAttribute("src") != this?.querySelector("video source")?.getAttribute("src") || video !== that) {
              video.pause()
            }
          })
          youtubes.forEach(youtube => { youtube.loaded && youtube.pause() })
      }
  }
  customElements.define('viewport-video', ViewportVideo);
}

// youtube iframe API tigger function
window.onYouTubeIframeAPIReady = function() {
  const dataEvent = new CustomEvent('youTubeReady', { bubbles: true });
  document.dispatchEvent(dataEvent);
}
if(!customElements.get("viewport-youtube")) {
  class ViewportYoutube extends HTMLElement {
      constructor() {
          super();
      }
      connectedCallback() {
        this.init()
      }
      init(){
        this.need_observe = this.hasAttribute("data-observer");
        this.api_player = this.hasAttribute("data-api");
        this.pauseAllDOM = this.getAttribute("data-pause-all-dom") || 'body'
        this.isMobile = window.innerWidth < 1024;
        this.initObserver();
      }
      initObserver() {
          if("IntersectionObserver" in window) {
              this.observer = new IntersectionObserver(entries => {
                  entries.forEach(entry => {
                      if(!isElementVisible(this)) return
                      if(entry.isIntersecting) {
                          if(this.loaded) {
                            this.hasAttribute("data-observer") && this.play();
                          } else {
                              this.loadContent();
                              this.hasAttribute("data-observer") && setTimeout(() => { this.play(); }, 1500)
                          }
                          !this.hasAttribute("data-observer") && this.observer.unobserve(entry.target);
                          !this.hasAttribute("data-observer") && this.observer.disconnect();
                      } else {
                          if(this.loaded && this.hasAttribute("data-observer")) { this.pause() }
                      }
                  })
              }, {
                  threshold: 0
              })
              this.observer.observe(this);
          } else {
              this.loadContent();
          }
      }
      loadContent() {
          if (!this.getAttribute("loaded") || this.getAttribute("loaded") === "false") {
              const template = this.querySelector("template");
              if (template && template.content && template.content.firstElementChild) {
                  const content = document.createElement("div");
                  content.appendChild(template.content.firstElementChild.cloneNode(true));
                  this.setAttribute("loaded", true);
                  this.loaded = true;
                  this.toggleBtn = this.querySelector(".video-play-btn");
                  const deferredElement = this.deferredElement = this.appendChild(content.querySelector("iframe"));
                  const src = deferredElement.getAttribute("data-src");
                  src && deferredElement.setAttribute("src", src);
                  this.initVideoControls(deferredElement);
                  this.api_player && document.addEventListener('youTubeReady', this.onYouTubeIframeAPIReady.bind(this));
              }
          }
      }
      play() {
        const doPlay = () => {
          this.pauseAll();
          this.removePlaceholder();
          this.deferredElement?.contentWindow.postMessage('{"event":"command","func":"playVideo","args":""}','*');
        };

        if (!this.deferredElement) {
          this.setAttribute('loaded', 'false');
          this.loadContent();
          // 等待加载完成后播放，失败也继续尝试
          setTimeout(() => this.deferredElement && doPlay(), 100);
        } else {
          doPlay();
        }
      }
      pause() {
          this.deferredElement?.contentWindow.postMessage('{"event":"command","func":"' + 'pauseVideo' + '","args":""}', '*');
      }
      removePlaceholder() {
          this.togglePlayButton('hidden');
          const placeholder = this.querySelector(".video-placeholder");
          placeholder && (placeholder.style.display = "none");
      }
      initVideoControls(video) {
          const playButton = this.querySelector(".video-play-btn");
          playButton && playButton.addEventListener("click", () => {
              this.play();
          })
          this.initAPI();
      }
      togglePlayButton(toggle) {
          const playButton = this.querySelector(".video-play-btn");
          const playerMask = this.querySelector("#player-mask");
          if(!playButton) return;

          if(toggle === 'show') {
              playButton.style.display = 'block';
              playerMask && (playerMask.style.display = 'block');
          } else {
              playButton.style.display = 'none';
              playerMask && (playerMask.style.display = 'none');
          }
      }
      initAPI() {
          if(!this.api_player) return;
          if(window.YT) return;
          var tag = document.createElement('script');
          tag.src = "https://www.youtube.com/iframe_api";
          var firstScriptTag = document.getElementsByTagName('script')[0];
          firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
      }
      getVideoId(url) {
          const regExp = /^.*(?:v=|be\/|embed\/|v\/|e\/|watch\?v=|vi\/|u\/\w\/|shorts\/)([^#\&\?]{11}).*/;
          const match = url.match(regExp);
          return match ? match[1] : null;
      }
      onYouTubeIframeAPIReady() {
          if(!this.api_player) return;
          const id = this.getVideoId(this.deferredElement.getAttribute("data-src"));
          const dom_id = this.deferredElement.getAttribute("id");
          if(!id) return;
          this.player = new YT.Player(dom_id, {
              videoId: id,
              playerVars: {
                'playsinline': 1,
                'controls': this.hasAttribute("controls") ? 1 : 0
              },
              events: {
                  'onStateChange': this.onStateChange.bind(this)
              }
          })
      }
      onStateChange(event) {
        if(event.data === 1) {
          this.pauseAll()
        } else if (event.data === YT.PlayerState.ENDED) {
          // 播放完成
          this.togglePlayButton('show')
        }
      }
      pauseAll(dom = document.querySelector(this.pauseAllDOM)) {
          const that = this
          const videos = dom.querySelectorAll("viewport-video");
          const youtubes = dom.querySelectorAll("viewport-youtube");
          videos.forEach(video => { video.loaded && video.pause() })
          youtubes.forEach(youtube => {
              if(!youtube.loaded) return
              if(youtube?.querySelector("iframe")?.getAttribute("src") != this?.querySelector("iframe")?.getAttribute("src") || youtube !== that) {
                  youtube.pause()
              }
          })
      }
  }
  customElements.define('viewport-youtube', ViewportYoutube);
}

if (!customElements.get("jky-media-swiper")) {
  class JkyMediaSwiper extends HTMLElement {
    constructor() {
      super();
      this.swiperInstance = null;
      this.intersectionObserver = null;
      this.mediaQuery = window.matchMedia("(max-width: 1023px)");
      this.loop = this.hasAttribute("data-loop");
      this.autoplay = this.hasAttribute("data-autoplay");
      this.handleSlideChange = this.handleSlideChange.bind(this);
    }
    get isMobile() {
      return this.mediaQuery.matches;
    }
    connectedCallback() {
      this.swiperElement = this.querySelector(".swiper");
      this.swiperWrapper = this.querySelector(".swiper-wrapper");
      this.nextButton = this.querySelector(".swiper-button-next");
      this.prevButton = this.querySelector(".swiper-button-prev");
      this.paginationElement = this.querySelector(".swiper-pagination");

      this.setupSingleMediaObserver();
      this.ensureLoopSlides();
      this.observeWhenVisible();
    }

    disconnectedCallback() {
      if (this.intersectionObserver) {
        this.intersectionObserver.disconnect();
        this.intersectionObserver = null;
      }

      if (this.swiperInstance) {
        this.swiperInstance.destroy(true, true);
        this.swiperInstance = null;
      }

      this.removeClonedSlides();
    }

    setupSingleMediaObserver() {
      if (!this.autoplay) return;

      const selector = this.isMobile
        ? ".mb-slide viewport-youtube, .mb-slide viewport-video"
        : ".pc-slide viewport-youtube, .pc-slide viewport-video";
      const medias = this.querySelectorAll(selector);

      if (medias.length === 1) {
        medias[0].setAttribute("data-observer", "");
      }
    }

    removeClonedSlides() {
      if (!this.swiperWrapper) return;
      this.swiperWrapper.querySelectorAll('[data-jky-clone="true"]').forEach((slide) => slide.remove());
    }

    ensureLoopSlides() {
      if (!this.loop || !this.swiperWrapper) return;

      this.removeClonedSlides();

      const originalSlides = Array.from(this.swiperWrapper.children).filter(
        (slide) => slide.dataset.jkyClone !== "true"
      );

      if (originalSlides.length === 0 || originalSlides.length >= 3) return;

      const fragment = document.createDocumentFragment();
      for (let j = 0; j < 3; j++) {
        originalSlides.forEach((slide) => {
          const clone = slide.cloneNode(true);
          clone.dataset.jkyClone = "true";
          fragment.appendChild(clone);
        });
      }

      this.swiperWrapper.appendChild(fragment);
    }

    observeWhenVisible() {
      if (!this.swiperElement || this.swiperInstance || this.intersectionObserver) return;

      this.intersectionObserver = new IntersectionObserver((entries) => {
        if (!entries[0]?.isIntersecting) return;

        this.init();
        this.intersectionObserver.disconnect();
        this.intersectionObserver = null;
      }, {
        rootMargin: "200px 0px",
      });

      this.intersectionObserver.observe(this);
    }

    init() {
      if (!this.swiperElement || this.swiperInstance) return;

      const slideCount = this.swiperWrapper
        ? this.swiperWrapper.querySelectorAll(".swiper-slide").length
        : 0;
      const options = this.options = {
        loop: this.loop,
        slidesPerView: 'auto',
        loopedSlides: Math.min(slideCount, 5),
        allowTouchMove: true,
        spaceBetween: 12,
        slideVisibleClass: 'media-slide-visible',
        watchSlidesProgress: true,
        watchSlidesVisibility: true,
        breakpoints: {
          1024: {
            allowTouchMove: false,
            spaceBetween: 20
          }
        },
        on: {
          slideChange: this.handleSlideChange
        }
      };
      if (this.nextButton && this.prevButton) {
        options.navigation = {
          nextEl: this.nextButton,
          prevEl: this.prevButton
        };
      }
      if (this.paginationElement) {
        options.pagination = {
          el: this.paginationElement,
          clickable: true,
        };
      }
      if (this.autoplay) {
        options.autoplay = {
          delay: Number(this.getAttribute("data-delay")) * 1000 || 5000,
          disableOnInteraction: false
        };
      }
      this.swiperInstance = new Swiper(this.swiperElement, options);
    }
    handleSlideChange(e) {
      try {
        const visibleIndexes = new Set(
          Array.from(e.visibleSlides || []).map((item) => item.getAttribute("data-swiper-slide-index"))
        );

        e.slides.forEach((slide) => {
          const slideIndex = slide.getAttribute("data-swiper-slide-index");
          if (visibleIndexes.has(slideIndex)) return;

          const media = slide.querySelector("viewport-video, viewport-youtube");
          if (media?.pause) media.pause();
        });
      } catch (error) {}
    }
  }
  customElements.define('jky-media-swiper', JkyMediaSwiper);
}

/**
 * Cookiebot 插件加 aria-hidden="true"，让 axe/屏幕阅读器完全忽略该隐藏区域
 */
(function() {
  function fixCookiebotLabels() {
  fixCookiebotLinkUnderline();
  fixReferralCandyFrameTitle();
  var dialog = document.getElementById('CybotCookiebotDialog');
  if (!dialog) return;
  var hiddenAreas = dialog.querySelectorAll('[aria-label*="[#"]');
  hiddenAreas.forEach(function (el) {
    if (!el.getAttribute('aria-hidden')) {
      el.setAttribute('aria-hidden', 'true');
    }
  });
}

  function fixReferralCandyFrameTitle() {
    var frame = document.getElementById('refcandy-candyjar');
    if (!frame || frame.getAttribute('title')) return;
    var language = document.documentElement.lang.toLowerCase().split('-')[0];
    var titles = new Map([
      ['de', 'Empfehlungsprogramm'],
      ['es', 'Programa de recomendación'],
      ['fr', 'Programme de parrainage'],
      ['it', 'Programma di referral'],
      ['nl', 'Verwijzingsprogramma']
    ]);
    frame.setAttribute('title', titles.get(language) || 'Referral program');
  }

  function fixGoogleMerchantFrameTitle() {
    var frame = document.querySelector('iframe#merchantwidgetiframe');
    if (!frame || (frame.getAttribute('title') || '').trim()) return;
    frame.setAttribute('title', 'Google store ratings');
  }

  /**
   * CMP 横幅（#cmpwrapper 的 open shadow root）内的「第三方」链接 .cmplink.cmplinkvendors
   * 位于 Shadow DOM 中，页面 CSS 无法穿透，需向其 shadowRoot 注入下划线样式，
   * 满足 WCAG 1.4.1 link-in-text-block（链接不能仅以颜色作为与周围文本的区分）
   * 幂等：已注入则跳过；host 尚未渲染时由外层 MutationObserver 再次触发
   */
  var cmpLinkRoot;
  var cmpLinkObserver;
  var cmpPreviewRoots = new Map();
  var cmpPreviewRetry;

  function fixCmpPreviewCheckboxes() {
    cmpPreviewRoots.forEach(function (observer, root) {
      if (!root.host.isConnected) {
        observer.disconnect();
        cmpPreviewRoots.delete(root);
      }
    });
    var pendingRoot = false;
    document.querySelectorAll('.cmppreviewroot').forEach(function (host) {
      var root = host.shadowRoot;
      if (!root) {
        pendingRoot = true;
        return;
      }
      if (!cmpPreviewRoots.has(root)) {
        var observer = new MutationObserver(function () {
          if (!root.getElementById('a11y-cmp-preview-checkbox-size')) fixCmpPreviewCheckboxes();
        });
        observer.observe(root, { childList: true, subtree: true });
        cmpPreviewRoots.set(root, observer);
      }
      if (root.getElementById('a11y-cmp-preview-checkbox-size')) return;
      var style = document.createElement('style');
      style.id = 'a11y-cmp-preview-checkbox-size';
      style.textContent = 'input.cmpcheckboxpreview{min-width:24px!important;min-height:24px!important;box-sizing:border-box;}';
      root.appendChild(style);
    });
    // Attaching a shadow root does not notify the document's MutationObserver.
    if (pendingRoot && !cmpPreviewRetry) {
      cmpPreviewRetry = setTimeout(function () {
        cmpPreviewRetry = undefined;
        fixCmpPreviewCheckboxes();
      }, 100);
    }
  }

  function fixCookiebotLinkUnderline() {
    fixCmpPreviewCheckboxes();
    var wrapper = document.getElementById('cmpwrapper');
    if (!wrapper || !wrapper.shadowRoot) return;
    if (cmpLinkRoot !== wrapper.shadowRoot) {
      if (cmpLinkObserver) cmpLinkObserver.disconnect();
      cmpLinkRoot = wrapper.shadowRoot;
      cmpLinkObserver = new MutationObserver(function () {
        if (!cmpLinkRoot.getElementById('a11y-cmplink-underline')) fixCookiebotLinkUnderline();
      });
      cmpLinkObserver.observe(cmpLinkRoot, { childList: true, subtree: true });
    }
    if (wrapper.shadowRoot.getElementById('a11y-cmplink-underline')) return;
    var style = document.createElement('style');
    style.id = 'a11y-cmplink-underline';
    style.textContent = '.cmplink,.cmplinkvendors{text-decoration:underline !important;}a.cmpmorelink.cmptxt_cookies,a.cmpmorelink.cmptxt_btn_more{display:inline-flex!important;align-items:center;min-width:24px!important;min-height:24px!important;box-sizing:border-box;}input.cmpcheckboxpreview{min-width:24px!important;min-height:24px!important;}@media(max-width:767px){#cmpbox:has(>.cmplogo2) .cmpmore:has(>a.cmpmorelink.cmptxt_btn_more){padding-bottom:24px!important;}}';
    wrapper.shadowRoot.appendChild(style);
  }

  var timer;
  var observer = new MutationObserver(function () {
    fixGoogleMerchantFrameTitle();
    fixCookiebotLinkUnderline();
    clearTimeout(timer);
    timer = setTimeout(fixCookiebotLabels, 100);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  fixGoogleMerchantFrameTitle();
  fixCookiebotLinkUnderline();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fixCookiebotLabels);
  } else {
    fixCookiebotLabels();
  }
})();

/**
 * Remove empty links from the page's main content (WCAG 2.4.4 / 4.1.2) 博客富文本空链接情况.
 */
// (function() {
//   function initEmptyLinkFix() {
//     var main = document.getElementById('MainContent');
//     if (!main) return;

//     function removeEmptyLinks() {
//       main.querySelectorAll('a[href]').forEach(function(link) {
//         var hasText = link.textContent.trim().length > 0;
//         var hasAccessibleName = Boolean(
//           (link.getAttribute('aria-label') || '').trim() ||
//           (link.getAttribute('aria-labelledby') || '').trim() ||
//           (link.getAttribute('title') || '').trim()
//         );
//         var hasAccessibleContent = link.querySelector('img[alt]:not([alt=""]), svg title');
//         if (!hasText && !hasAccessibleName && !hasAccessibleContent) link.remove();
//       });
//     }

//     removeEmptyLinks();
//     new MutationObserver(removeEmptyLinks).observe(main, {
//       childList: true,
//       subtree: true
//     });
//   }

//   document.readyState === 'loading'
//     ? document.addEventListener('DOMContentLoaded', initEmptyLinkFix, { once: true })
//     : initEmptyLinkFix();
// })();

