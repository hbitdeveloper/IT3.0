function isMobileScreen() {
    return window.innerWidth <= 1024
}

class StickyScroll extends HTMLElement {
        constructor() {
            super();

            this.inView = false;
            this.hasListenWindowScroll = false;
            this.preStatus = 0;
            this.currentStatus = 0;
            this.changeRatio = 0;
            this._rafId = null;
        }

        connectedCallback() {
            const disabled = this.hasAttribute("data-mobile-disabled") && isMobileScreen();
            if(disabled) return;

            this.stickyContainer = this.querySelector(".sticky-scroll-container");
            if(!this.stickyContainer) return;

            this.originalHeight = this.stickyContainer.offsetHeight;
            this.stickyRatio = Number(this.getAttribute("data-sticky-distance")) || 0;
            this.stickyScrollDistance = document.documentElement.clientHeight * this.stickyRatio;
            this.getTriggerOffset();
            this.topHalt = parseInt(this.getAttribute("data-top-halt")) || 0;
            this.bottomHalt = parseInt(this.getAttribute("data-bottom-halt")) || 0;
            
            !(this.stickyScrollDistance > 0 && this.stickyScrollDistance - this.topHalt - this.bottomHalt <= 0) && (
                this._rafId = null,
                this.boundHandleScrollEffect = this._onScroll.bind(this),
                this.hasAttribute("data-initialized") || this.initializeHeight(),
                this.observeScrollIntoView(),

                requestAnimationFrame(() => {
                    this.getReferenceScrollY();
                    this.handleScrollEffect();
                })
            )

            this.bindResize();
        }

        disconnectedCallback() {
            this.observer && this.observer.disconnect();
            this._rafId && (cancelAnimationFrame(this._rafId), this._rafId = null);
            this.removeListenWindowScroll();
            this.removeResize();
        }
        _onScroll() {
            this._rafId || (this._rafId = requestAnimationFrame(() => {
                this._rafId = null,
                this.handleScrollEffect()
            }))
        }
        observeScrollIntoView() {
            this.observer = new IntersectionObserver(entries => {
                this.inView = entries[0].isIntersecting;
                this.inView && this.hasAttribute("data-initialized") && this.referencePageScrollY == null && this.getReferenceScrollY();
                this.inView ? this.listenWindowScroll() : this.removeListenWindowScroll();
            }, {
                root: null,
                rootMargin: "200px 0px 200px 0px",
                threshold: 0
            });
            this.observer.observe(this);
        }
        getTriggerOffset() {
            this.triggerPosition = this.getAttribute("data-trigger-position") || "top";
            const clientHeight = document.documentElement.clientHeight;

            if (this.triggerPosition === "top") {
                this.triggerOffset = 0;
            } else if (this.triggerPosition === "center") {
                this.triggerOffset = clientHeight / 2;
            } else {
                this.triggerOffset = clientHeight;
            }
        }
        getReferenceScrollY() {
            const rect = this.getBoundingClientRect()
            , pageScrollTop = window.scrollY || document.documentElement.scrollTop;
            this.referencePageScrollY = pageScrollTop + rect.top - this.triggerOffset
        }
        listenWindowScroll() {
            if (this.hasListenWindowScroll) return;
            window.addEventListener(
                "scroll",
                this.boundHandleScrollEffect,
                { passive: true }
            );
            this.hasListenWindowScroll = true;
            this.handleScrollEffect();
        }
        removeListenWindowScroll() {
            this.hasListenWindowScroll && (window.removeEventListener("scroll", this.boundHandleScrollEffect),
            this.hasListenWindowScroll = !1)
        }
        initializeHeight() {
            this.style.height = `${this.originalHeight + this.stickyScrollDistance}px`,
            this.setAttribute("data-initialized", "true")
        }
        handleScrollEffect() {
            const currentPageScrollY = window.scrollY || document.documentElement.scrollTop;
            const rect = this.getBoundingClientRect();
            const clientHeight = document.documentElement.clientHeight;
            let newRatio;
            if (rect.top <= this.triggerOffset && rect.bottom > clientHeight) {
                console.log("in view");
                const ratio = (currentPageScrollY - this.referencePageScrollY - this.topHalt) / (this.stickyScrollDistance + this.triggerOffset - this.topHalt - this.bottomHalt);
                newRatio = Math.min(1, Math.max(0, ratio))
            } else {
                newRatio = rect.top > this.triggerOffset ? newRatio = 0 : newRatio = 1;
            }
            newRatio !== this.changeRatio && (
                this.changeRatio = newRatio,
                this.changeRatio <= 0 ? this.currentStatus = 0 : this.changeRatio >= 1 ? this.currentStatus = 2 : this.currentStatus = 1,
                this.preStatus !== this.currentStatus && (this.currentStatus === 1 ? (this.classList.add("sticky-scroll--effect"),
                this.classList.remove("sticky-scroll--end")) : this.currentStatus === 2 ? (this.classList.add("sticky-scroll--end"),
                this.classList.remove("sticky-scroll--effect")) : (this.classList.remove("sticky-scroll--effect"),
                this.classList.remove("sticky-scroll--end"))),
                this.preStatus = this.currentStatus,
                this.style.setProperty("--change-ratio", this.changeRatio)
            )
        }

        bindResize() {
            this.boundResize = this.onResize.bind(this);
            window.addEventListener("resize", this.boundResize, { passive: true });
        }
        removeResize() {
            this.boundResize && window.removeEventListener("resize", this.boundResize);
        }
        onResize() {
            if (this._resizeRaf) return;

            this._resizeRaf = requestAnimationFrame(() => {
            this._resizeRaf = null;

            this.handleResize();
            });
        }
        handleResize() {
        /**
         * mobile disabled
         */
        const disabled =
        this.hasAttribute("data-mobile-disabled") && isMobileScreen();

        /**
         * desktop -> mobile
         */
        if (disabled && !this.disabled) {
        this.disabled = true;

        this.removeListenWindowScroll();

        this.style.height = "";

        return;
        }

        /**
         * mobile -> desktop
         */
        if (!disabled && this.disabled) {
        this.disabled = false;
        }

        /**
         * re-measure
         */

        this.stickyRatio = Number(this.getAttribute("data-sticky-distance")) || 0;
        this.stickyScrollDistance =
        document.documentElement.clientHeight * this.stickyRatio;

        this.getTriggerOffset();

        /**
         * recompute reference
         */
        this.getReferenceScrollY();

        /**
         * refresh state
         */
        this.handleScrollEffect();
    }
}

if (!customElements.get("sticky-scroll")) {
    customElements.define("sticky-scroll", StickyScroll);
}

if(!customElements.get("power-scroll")) {
    class PowerScroll extends StickyScroll {
        constructor() {
            super();
            this.threshold = 0.4; // 40%
            this.activated = false; // 开关：确保只执行一次
        }

        handleScrollEffect() {
            super.handleScrollEffect();
            const ratio = this.changeRatio;

            // 超过阈值 → 只触发一次
            if (ratio > this.threshold && !this.activated) {
            this.activated = true;
            this.switchToActive();
            }

            // 低于阈值 → 只触发一次
            if (ratio <= this.threshold && this.activated) {
            this.activated = false;
            this.switchToDefault();
            }
        }

        // 切换到激活态（40%+）
        switchToActive() {
            const products = this.querySelectorAll(".power-scroll-product");
        
            products[0] && products[0].classList.remove("active");
            products[1] && products[1].classList.add("active");

            const target = Number(this.dataset.targetPower) || 1200;
            const start = Number(this.dataset.startPower) || 100;
            this.runPowerAnimate(this.querySelector(".power-num span"), start, target);
        }

        // 还原到默认态（40%-）
        switchToDefault() {
            const products = this.querySelectorAll(".power-scroll-product");
        
            products[1] && products[1].classList.remove("active");
            products[0] && products[0].classList.add("active");

            const start = Number(this.dataset.startPower) || 100;
            const target = Number(this.dataset.targetPower) || 1200;
            requestAnimationFrame(() => {
                this.runPowerAnimate(this.querySelector(".power-num span"), target, start);
            });
        }

        // 数字滚动动画
        runPowerAnimate(el, from, to, duration = 600) {
            if (!el || from === to) return;
            // clearInterval(this.powerAnimateTimer);
            if (this.powerAnimateRaf) {
                cancelAnimationFrame(this.powerAnimateRaf);
            }

            let curr = from;
            const difference = Math.abs(to - from);
            const totalFrames = duration / 16;
            const step = Math.ceil(difference / totalFrames) || 1;
            const direction = from < to ? 1 : -1;

            this.powerAnimateTimer = setInterval(() => {
                curr += step * direction;

                // 到达终点判断
                if (direction === 1 ? curr >= to : curr <= to) {
                    curr = to;
                    clearInterval(this.powerAnimateTimer);
                }

                el.innerText = curr;
            }, 16);
        }
    }
    customElements.define("power-scroll", PowerScroll);
}

if(!customElements.get("key-scroll")) {
    class KeyScroll extends StickyScroll {
        constructor() {
            super();
            this.current = 0;
            this.raf = null;
            this.singleFrame = false;
        }
        connectedCallback() {
            super.connectedCallback();
            this.top_min = window.innerWidth > 1024 ? 18.6 : 13;
            this.scale_min = window.innerWidth > 1024 ? 0.62 : 0.72;

            this.singleFrame = this.hasAttribute("data-single-frame");

            this.section = this;
            this.headline = this.querySelector(".headline");
            this.mainTitle = this.headline.querySelector(".key-scroll-heading");
            this.f1 = this.querySelector(".frame-1");
            this.f2_video = this.querySelector(".frame-video-2");
            this.f2_video_mb = this.querySelector(".frame-video-2__mb");
            this.f2 = this.querySelectorAll(".frame-2");
            this.f3 = this.querySelectorAll(".frame-3");
            this.f3_video = this.querySelector(".frame-video-3");
            this.f3_video_mb = this.querySelector(".frame-video-3__mb");
            this.copy1 = this.querySelector(".copy-1");
            this.copy2 = this.querySelector(".copy-2");

            this.update = this.update.bind(this);
            this.render = this.render.bind(this);

            this.setupPositionObserver();
        }

        handleScrollEffect() {
            if (this.inView) {
                const rect = this.getBoundingClientRect();
                const actualReference =
                    (window.scrollY || document.documentElement.scrollTop)
                    + rect.top
                    - this.triggerOffset;
                if (
                    Math.abs(
                        actualReference - this.referencePageScrollY
                    ) > 20
                ) {
                    this.referencePageScrollY = actualReference;
                }
            }

            super.handleScrollEffect();
            this.update();
        }

        handleResize() {
            super.handleResize();
            this.update();
        }

        disconnectedCallback() {
            super.disconnectedCallback();
            window.removeEventListener('resize', this.update);

            if (this.positionObserver) {
                this.positionObserver.disconnect();
            }

            if (this.positionRaf) {
                cancelAnimationFrame(this.positionRaf);
            }
        }

        update() {
            this.top_min = window.innerWidth > 1024 ? 18.6 : 13;
            this.scale_min = window.innerWidth > 1024 ? 0.62 : 0.72;
            console.log("update:", this.changeRatio);
            if (!this.raf) this.raf = requestAnimationFrame(this.render.bind(this));
        }

        frameVideoPlay(video) {
            if(!video) return;
            const isPlaying =
                !video.paused &&
                !video.ended &&
                video.readyState > 2;
            if(isPlaying) return;
            video.pause();
            video.currentTime = 0;
            video.play();
        }
        frameVideoPause(video) {
            if(!video) return;
            video.pause();
            video.currentTime = 0;
        }

        render() {
            const target = this.changeRatio || 0;
            this.current += (target - this.current) * 0.105;
            const p = this.current;

            if (this.singleFrame) {
                const s12 = this.smooth(this.range(p, 0.18, 0.38));
                
                this.f1.style.opacity = 1 - s12;
                this.f1.style.transform = `scale(${this.mix(1, 1.018, s12)}) translateY(${this.mix(0, -8, s12)}px)`;
                
                const f2_opacity = s12;
                this.f2.forEach(item => {
                    item.style.opacity = f2_opacity;
                    item.style.transform = `scale(${this.mix(0.992, 1.008, s12)}) translateY(${this.mix(16, 0, s12)}px)`;
                });
                this.f3.forEach(item => {
                    item.style.opacity = 0;
                });

                // 单帧模式下的视频播放控制
                if(f2_opacity > 0.6) {
                    !isMobileScreen() && this.frameVideoPlay(this.f2_video);
                    isMobileScreen() && this.frameVideoPlay(this.f2_video_mb);
                } else {
                    !isMobileScreen() && this.frameVideoPause(this.f2_video);
                    isMobileScreen() && this.frameVideoPause(this.f2_video_mb);
                }

                const hMove = this.smooth(this.range(p, 0.08, 0.31));
                const hTop = this.mix(50, this.top_min, hMove);
                const hScale = this.mix(1, this.scale_min, hMove);
                this.headline.style.top = hTop + "%";
                this.headline.style.transform = `translate(-50%, -50%) scale(${hScale})`;
                this.headline.style.opacity = this.mix(1, 0.98, hMove);
                if(isMobileScreen()) {
                    this.headline.style.width = 100 * (1 / hScale) + "%";
                }

                if (this.copy1) {
                    const c1In = this.smooth(this.range(p, 0.3, 0.44));
                    this.copy1.style.opacity = c1In;
                    this.copy1.style.transform = `translateY(${this.mix(32, 0, c1In)}px)`;
                    this.copy1.style.filter = `blur(${this.mix(8, 0, c1In)}px)`;
                }
                if (this.copy2) {
                    this.copy2.style.opacity = 0;
                }

                if (Math.abs(target - this.current) > 0.0005) {
                    this.raf = requestAnimationFrame(this.render);
                } else {
                    this.raf = null;
                }
                return;
            }

            // Scene crossfades. Longer overlap = less PPT-like.
            const s12 = this.smooth(this.range(p, 0.18, 0.38));
            const s23 = this.smooth(this.range(p, 0.58, 0.8));

            this.f1.style.opacity = 1 - s12;

            const f2_opacity = Math.min(s12, 1 - s23 * 0.95);
            this.f2.forEach(item => item.style.opacity = f2_opacity);
            if(f2_opacity > 0.6) {
                !isMobileScreen() && this.frameVideoPlay(this.f2_video);
                isMobileScreen() && this.frameVideoPlay(this.f2_video_mb);
                !isMobileScreen() && this.frameVideoPause(this.f3_video);
                isMobileScreen() && this.frameVideoPause(this.f3_video_mb);
            } else {
                !isMobileScreen() && this.frameVideoPause(this.f2_video);
                isMobileScreen() && this.frameVideoPause(this.f2_video_mb);
            }

            const f3_opacity = s23;
            this.f3.forEach(item => item.style.opacity = f3_opacity);
            if(f3_opacity > 0.6) {
                !isMobileScreen() && this.frameVideoPlay(this.f3_video);
                isMobileScreen() && this.frameVideoPlay(this.f3_video_mb);
                !isMobileScreen() && this.frameVideoPause(this.f2_video);
                isMobileScreen() && this.frameVideoPause(this.f2_video_mb);
            } else {
                !isMobileScreen() && this.frameVideoPause(this.f3_video);
                isMobileScreen() && this.frameVideoPause(this.f3_video_mb);
            }

            // Very restrained camera drift for premium feel.
            this.f1.style.transform = `scale(${this.mix(1, 1.018, s12)}) translateY(${this.mix(0, -8, s12)}px)`;
            this.f2.forEach(item => item.style.transform = `scale(${this.mix(0.992, 1.008, s12)}) translateY(${this.mix(16, 0, s12) - this.mix(0, -12, s23)}px)`);
            this.f3.forEach(item => item.style.transform = `scale(${this.mix(0.992, 1.002, s23)}) translateY(${this.mix(16, 0, s23)}px)`);
        
            // Header: exact first-screen hero -> compact top header.
            const hMove = this.smooth(this.range(p, 0.08, 0.31));
            const hTop = this.mix(50, this.top_min, hMove);
            const hScale = this.mix(1, this.scale_min, hMove);
            this.headline.style.top = hTop + "%";
            this.headline.style.transform = `translate(-50%, -50%) scale(${hScale})`;
            this.headline.style.opacity = this.mix(1, 0.98, hMove);
            if(isMobileScreen()) {
                this.headline.style.width = 100 * (1 / hScale) + "%";
            }

            // Copy one in scene 2, then out before scene 3.
            const c1In = this.smooth(this.range(p, 0.3, 0.44));
            const c1Out = this.smooth(this.range(p, 0.56, 0.68));
            const c1 = c1In * (1 - c1Out);
            this.copy1.style.opacity = c1;
            this.copy1.style.transform = `translateY(${this.mix(32, 0, c1In) - this.mix(0, -20, c1Out)}px)`;
            this.copy1.style.filter = `blur(${this.mix(8, 0, c1In) + this.mix(0, 5, c1Out)}px)`;

            // Copy two in scene 3.
            const c2In = this.smooth(this.range(p, 0.68, 0.82));
            this.copy2.style.opacity = c2In;
            this.copy2.style.transform = `translateY(${this.mix(32, 0, c2In)}px)`;
            this.copy2.style.filter = `blur(${this.mix(8, 0, c2In)}px)`;

            if (Math.abs(target - this.current) > 0.0005) {
            this.raf = requestAnimationFrame(this.render);
            } else {
            this.raf = null;
            }
        }

        clamp(v, min = 0, max = 1) {
            return Math.min(max, Math.max(min, v));
        }
        smooth(t) {
            return t * t * (3 - 2 * t);
        }
        mix(a, b, t) {
            return a + (b - a) * t;
        }
        range(p, a, b) {
            return this.clamp((p - a) / (b - a));
        }

        setupPositionObserver() {
            const parent = this.parentElement || document.body;

            this.positionObserver = new MutationObserver(() => {
                if (!this.inView) return;

                cancelAnimationFrame(this.positionRaf);

                this.positionRaf = requestAnimationFrame(() => {
                    this.getReferenceScrollY();
                    this.handleScrollEffect();
                });
            });

            this.positionObserver.observe(parent, {
                childList: true,
                subtree: true
            });
        }
    }
    customElements.define("key-scroll", KeyScroll);
}