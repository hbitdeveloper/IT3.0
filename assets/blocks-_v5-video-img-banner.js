if (!customElements.get("v5-video-img-banner")) {
  class V5VideoImgBanner extends HTMLElement {
    constructor() {
        super();
        this.currBlock = this;
        this.template = this.getAttribute('data-template');
        this.isVideoBg = this.getAttribute('data-bg-type') === 'video';
        this.pcClass = this.getAttribute('data-pc-class') || '';
        this.mbClass = this.getAttribute('data-mb-class') || '';
        this.videoFullMuted = this.getAttribute('data-video-full-muted') === 'true';
        this.lastViewportState = null;
        this.currEndVideoWrapper = null;
        this.currAnimateLine = null;
        this.observer = null;
    }

    connectedCallback() {
        this.initObserver = new IntersectionObserver( (entries, observer) => {
            entries[0].isIntersecting && (this.init(), observer.disconnect())
        }, {
            rootMargin: "-100px 0px -100px 0px"
        })
        this.initObserver.observe(this);
    }

    init() {
        this.initEventListeners();
        this.initViewportObserver();
        this.handleClickGAEvent();
        this.adjustDataCardPosition();
    }

    disconnectedCallback() {
        if (this.observer) {
            this.observer.disconnect();
        }
        this.initObserver.disconnect();
    }

    initEventListeners() {
        // 监听 jds-button-open-dialog 事件
        document.addEventListener('jdsButtonOpenDialog', (e) => {
            this.handleDialogOpen(e);
        });
    }

    handleDialogOpen(e) {
        const { id, node } = e.detail;
        // 仅处理属于当前 banner 实例内按钮触发的事件
        const sourceBlock = node.closest('v5-video-img-banner');
        if (!sourceBlock || sourceBlock !== this) return;

        const dialog = document.querySelector(`jds-dialog#${id}`);
        if (dialog) {
        // 如果 pc / mb 未配置视频
        const win_width = window.innerWidth;
        const parentNode = node.closest('.banner-info');

        const pcVideo = parentNode.querySelector('template[pc-video]');
        const mbVideo = parentNode.querySelector('template[mb-video]');

        if (win_width >= 1024 && !pcVideo) {
            return false;
        } else if (win_width < 1024 && !mbVideo) {
            return false;
        }

        // 设置类
        dialog.classList.add(this.pcClass, this.mbClass);

        // 创建关闭按钮 并 插入
        if (!dialog.shadowRoot.querySelector('.close-button')) {
            const close = document.createElement('jds-icon');
            const attrs = {
                class: 'close-button',
                name: 'close-line',
                part: 'close-button'
            };
            Object.entries(attrs).forEach(([key, value]) => close.setAttribute(key, value));
            dialog.shadowRoot.appendChild(close);
            // 注册关闭事件
            close.addEventListener('click', () => {
                dialog?.removeAttribute('open');

                // 重置视频播放
                const video = dialog.shadowRoot.querySelector('.content-wrap').querySelector('video, iframe');
                if (video.tagName === 'VIDEO') {
                    video.currentTime = 0;
                    video.muted = this.videoFullMuted;
                    video.pause();
                } else if (video.tagName === 'IFRAME') {
                    video.contentWindow.postMessage(
                        JSON.stringify({
                            event: 'command',
                            func: 'mute',
                            args: []
                        }),
                        '*'
                    );
                    video.contentWindow.postMessage(
                        JSON.stringify({
                            event: 'command',
                            func: 'pauseVideo',
                            args: []
                        }),
                        '*'
                    );
                }
            });
        }

        // 弹窗内容
        if (!dialog.shadowRoot.querySelector('.content-wrap')) {
            const content = document.createElement('div');
            const attrs = {
                class: 'content-wrap',
                part: 'content-wrap'
            };
            Object.entries(attrs).forEach(([key, value]) => content.setAttribute(key, value));
            const templateFragment =
            win_width >= 1024
                ? pcVideo.content.firstElementChild.cloneNode(true)
                : mbVideo.content.firstElementChild.cloneNode(true);
            content.appendChild(templateFragment);
            dialog.shadowRoot.appendChild(content);
        }

        dialog.setAttribute('open', true);

            const video = dialog.shadowRoot.querySelector('.content-wrap video, .content-wrap iframe');
            if (!video) return;

            if(video.tagName === 'VIDEO') {
                video.pause();
                video.currentTime = 0;
                video.muted = this.videoFullMuted;
                const play = () => { video.play().catch(() => {}); };
                if (video.readyState >= 2) {
                    play();
                } else {
                    video.addEventListener('loadeddata', play, { once: true });
                    video.load();
                }
            } else if (video.tagName === 'IFRAME') {
                if(this.videoFullMuted) {
                    video.contentWindow.postMessage(
                        JSON.stringify({
                            event: 'command',
                            func: 'mute',
                            args: []
                        }),
                        '*'
                    );
                }

                video.contentWindow.postMessage(
                    JSON.stringify({
                        event: 'command',
                        func: 'seekTo',
                        args: [0, true]
                    }),
                    '*'
                );

                video.contentWindow.postMessage(
                    JSON.stringify({
                        event: 'command',
                        func: 'playVideo',
                        args: []
                    }),
                    '*'
                );
            }
        }
    }

    initViewportObserver() {
        this.updateVideoWrapper();

        const handleAnimate = (item, isIn) => {
        if (isIn && this.currAnimateLine) {
            // 执行动画
            this.currAnimateLine.classList.remove('hidden');
            this.currAnimateLine.classList.add('active');
        }

        if (!item) return;

        const video = item.querySelector('viewport-video');
        if (!video) return;

        if (isIn) {
            // 进入视口：播放视频
            video.togglePlayButton && video.togglePlayButton('hidden');
            video.play && video.play();
        } else {
            // 移出视口：暂停视频
            video.togglePlayButton && video.togglePlayButton('show');
            video.pause && video.pause();
        }
        };

        // 创建交叉观察器，当 banner 进入/离开视口 15% 时触发
        this.observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.target !== this) continue;
                const isIn = entry.isIntersecting;
                // 状态未变化则跳过，防止频繁回调
                if (this.lastViewportState === isIn) return;
                this.lastViewportState = isIn;
                // 根据视口状态播放或暂停对应视频
                handleAnimate(this.currEndVideoWrapper, isIn);
            }
        }, {
            root: null,
            threshold: 0.15
        });

        // 开始监听当前 banner 元素
        this.observer.observe(this);
    }

    updateVideoWrapper() {
        if (window.innerWidth < 1024) {
            this.currEndVideoWrapper = this.querySelector('.mb-banner-video');
            this.currAnimateLine = this.querySelector('.mb-flash-line');
        } else {
            this.currEndVideoWrapper = this.querySelector('.pc-banner-video');
            this.currAnimateLine = this.querySelector('.pc-flash-line');
        }
    }

    handleClickGAEvent() {
        let eventName = '';
        let bannerTitle = '';
        if (window.innerWidth >= 1024) {
            bannerTitle = this.querySelector('.blocks-content-heading .heading')?.textContent.trim() || '';
        } else {
            bannerTitle = this.querySelector('.blocks-content-heading .mb_heading')?.textContent.trim() || '';
        }
        let params = {};
        if (this.template === 'index') {
            eventName = '5.0_homepage_user_clicks'
            params = {
                module: "Media Content",
                position: bannerTitle
            }
        } else if (this.template === 'product') {
            eventName = '5.0_products_details_page_user_clicks'
            params = {
                product_spu_name: this.getAttribute('data-product-title') || '',
                module: "Header Banner",
                position: bannerTitle
            }
        }

        this.querySelectorAll(`jds-button`).forEach((item) => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                params.button_name = e.target.textContent.trim() || '';
                if (e.target.href) {
                    params.link = e.target.href;
                }
                gaPushDataLayer(eventName, params);
            });
        });
    }

    adjustDataCardPosition() {
        const dataCardGroup = this.querySelector('.v-data-card-group');
        if (dataCardGroup && window.innerWidth < 1024) {
            const mbDataCardBox = this.querySelector('.mb-data-card-box');
            if (mbDataCardBox) {
                mbDataCardBox.appendChild(dataCardGroup);
            }
        }
    }
  }

  customElements.define("v5-video-img-banner", V5VideoImgBanner);
}