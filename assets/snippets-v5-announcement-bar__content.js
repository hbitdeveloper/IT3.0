if (!customElements.get("jky-v5-announment-bar")) {
    class JkyV5AnnounmentBar extends HTMLElement {
        constructor() {
            super()
            this.DOM = {
                swiper: this.querySelector('.v5-announce-bar-swiper'),
                wrapper: this.querySelector('.swiper-wrapper-container'),
                closeBtn: this.querySelector('.v5-announcement-bar__close'),
            }
            this.speed = Number(this.getAttribute('data-speed')) || 5;
            this.text = {
                days: this.getAttribute('data-days'),
                hrs: this.getAttribute('data-hrs'),
                mins: this.getAttribute('data-mins'),
                secs: this.getAttribute('data-secs'),
                ends_in: this.getAttribute('data-ends-in'),
            }
            this.isMobile = window.innerWidth <= 1024;
            this.serverTime = 0;
            this.show_count_down = JSON.parse(this.getAttribute('data-show-count-down')) || false;
            setTimeout(() => {
                this.init()
            }, 20)
        }
        async init() {
            const announceBarFlag = window.sessionStorage.getItem("announce-bar");
            if (announceBarFlag == "true" && this.isMobile) {
                this.parentElement.classList.add('hidden');
                return false;
            } else {
                this.parentElement.classList.remove('hidden');
                this.parentElement.classList.add('flex');
            }
            this.isMobile && this.DOM.closeBtn.addEventListener('click', () => {
                this.parentElement.classList.add('hidden');
                window.sessionStorage.setItem("announce-bar", "true");
            })
            try {
                const blocks = JSON.parse(this.querySelector('script[type="application/json"]').textContent.trim());
                if (!blocks || blocks.length === 0) return;
                this.blocks = blocks;
            } catch(e) { return; }
            await this.getServerTime();
            this.initAnnouncebar();
        }
        async getServerTime() {
            const pageInfo = window && window.pageInfo ? window.pageInfo : null;
            if (!pageInfo || !pageInfo.api || !pageInfo.shopId || !pageInfo.cr) return;
            const url = `${pageInfo.api}/osconsumerapi/v1/com/get-server-time?shopify_shop_id=${encodeURIComponent(pageInfo.shopId)}&cr=${encodeURIComponent(pageInfo.cr)}`;
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            try {
                const resp = await fetch(url, { signal: controller.signal, cache: 'no-store' });
                clearTimeout(timeout);
                if (!resp.ok) return;
                const res = await resp.json();
                if (res && res.code === 200 && res.data && res.data.datetime != null) {
                    this.serverTime = new Date(res.data.datetime).getTime();
                    if (this.serverTime < 1000000000000) this.serverTime = this.serverTime * 1000;
                }
            } catch (e) {
                clearTimeout(timeout);
            }
            if (!this.serverTime || this.serverTime === 0) this.serverTime = Date.now();
            this._clientStart = Date.now();
            this._baseServerTime = this.serverTime;
        }
        parseTime(str) {
            if (!str) return 0;
            const parts = String(str).trim().split(' ');
            const d = parts[0] ? parts[0].split(/[\/-]/).map(n => parseInt(n, 10)) : [];
            const t = parts[1] ? parts[1].split(':').map(n => parseInt(n, 10)) : [];
            if (d.length === 3) {
                return new Date(d[0], (d[1] || 1) - 1, d[2], t[0] || 0, t[1] || 0, t[2] || 0).getTime();
            }
            const p = Date.parse(str);
            return isNaN(p) ? 0 : p;
        }
        initAnnouncebar() {
            const now = this.serverTime;
            const bars = (this.blocks || [])
                .filter(item => item.begin_time && item.end_time)
                .map(item => ({
                    begin_ts: this.parseTime(item.begin_time),
                    end_ts: this.parseTime(item.end_time),
                    show_count_down: !!item.show_count_down,
                    link: item.link,
                    text: item.text,
                    text_mb: item.text_mb,
                    text_color: item.text_color,
                    countdown_bg_color: item.countdown_bg_color,
                    countdown_text_color: item.countdown_text_color,
                    countdown_label_color: item.countdown_label_color,
                }))
                .filter(item => item.begin_ts <= now && item.end_ts > now);
            if (bars.length === 0) return;
            this.filterBars = bars;
            let html = ''
            this.filterBars.forEach((block, index) => {
                const { show_count_down, link, text, text_mb, text_color, countdown_bg_color, countdown_text_color, countdown_label_color } = block;
                html += `
                    <div class="!w-full h-full flex items-center justify-center swiper-slide announce-swiper-slide v5-announce-swiper-slide-${index+1}">
                        <a href="${link || '#'}" rel="noopener noreferrer" class="w-full h-full flex items-center justify-center">
                            <div class="jky-ipad-text max-w-full flex items-center justify-center lg:flex lg:w-full lg:min-w-0 ${this.show_count_down ? 'flex-col lg:flex-row' : 'line-clamp-1'}  text-xs lg:text-base" style="color: ${text_color}; --countdown-bg-color: ${countdown_bg_color || '#FFFFFF'}; --countdown-text-color: ${countdown_text_color || '#242F20'}; --countdown-label-color: ${countdown_label_color || '#FFFFFF'}">
                                <div class="flex-1 font-semibold text-center lg:block lg:min-w-0 lg:flex-initial lg:truncate ${this.show_count_down && show_count_down == false ? 'flex items-center justify-center line-clamp-2 text-center' : 'line-clamp-1'}" >${this.isMobile ? text_mb || text : text}</div>
                                ${this.show_count_down && show_count_down ? `
                                    <div class="pt-2 lg:pl-6 lg:pt-0 countdown flex items-center justify-center gap-1 text-[color:var(--countdown-label-color)] text-xs lg:text-sm font-semibold leading-[1.4] whitespace-nowrap shrink-0">
                                        ${ this.text.ends_in ? `<span class="ends-in">${this.text.ends_in}</span>`: '' }
                                        <span class="countdown-values flex items-center gap-0.5">
                                            <span class="countdown-unit flex items-center gap-0.5"><span class="countdown-number inline-flex items-center justify-center min-w-[1.375rem] min-h-[1.375rem] h-[1.375rem] shrink-0 p-0.5 bg-[var(--countdown-bg-color)] text-[color:var(--countdown-text-color)] tabular-nums _days"></span>${this.text.days ? `<span class="countdown-label px-0.5 text-[0.625rem] leading-3">${this.text.days}</span>` : ''}</span>
                                            <span class="countdown-separator inline-flex items-center justify-center w-[0.1875rem] h-5 shrink-0 text-sm" aria-hidden="true">:</span>
                                            <span class="countdown-unit flex items-center gap-0.5"><span class="countdown-number inline-flex items-center justify-center min-w-[1.375rem] min-h-[1.375rem] h-[1.375rem] shrink-0 p-0.5 bg-[var(--countdown-bg-color)] text-[color:var(--countdown-text-color)] tabular-nums _hours"></span>${this.text.hrs ? `<span class="countdown-label px-0.5 text-[0.625rem] leading-3">${this.text.hrs}</span>` : ''}</span>
                                            <span class="countdown-separator inline-flex items-center justify-center w-[0.1875rem] h-5 shrink-0 text-sm" aria-hidden="true">:</span>
                                            <span class="countdown-unit flex items-center gap-0.5"><span class="countdown-number inline-flex items-center justify-center min-w-[1.375rem] min-h-[1.375rem] h-[1.375rem] shrink-0 p-0.5 bg-[var(--countdown-bg-color)] text-[color:var(--countdown-text-color)] tabular-nums _mins"></span>${this.text.mins ? `<span class="countdown-label px-0.5 text-[0.625rem] leading-3">${this.text.mins}</span>` : ''}</span>
                                            <span class="countdown-separator inline-flex items-center justify-center w-[0.1875rem] h-5 shrink-0 text-sm " aria-hidden="true">:</span>
                                            <span class="countdown-unit flex items-center gap-0.5"><span class="countdown-number inline-flex items-center justify-center min-w-[1.375rem] min-h-[1.375rem] h-[1.375rem] shrink-0 p-0.5 bg-[var(--countdown-bg-color)] text-[color:var(--countdown-text-color)] tabular-nums _secs"></span>${this.text.secs ? `<span class="countdown-label px-0.5 text-[0.625rem] leading-3">${this.text.secs}</span>` : ''}</span>
                                        </span>
                                    </div>
                                ` : ''}
                            </div>
                        </a>
                    </div>
                `
            });
            this.DOM.wrapper.innerHTML = html;
            if (this.filterBars && this.filterBars.length > 1 && window.Swiper) {
                this.DOM.swiper.classList.remove('swiper-no-swiping');
                new Swiper(this.DOM.swiper, {
                    loop: true,
                    slidesPerView: 1,
                    allowTouchMove: false,
                    autoplay: {
                        delay: (this.speed ? Number(this.speed) : 5) * 1000,
                        disableOnInteraction: false,
                    },
                    effect: "fade",
                    fadeEffect: {
                        crossFade: true,
                    },
                });
            }
            if (!this.show_count_down) return;
            this.filterBars.forEach((item, index) => {
                const els = this.querySelectorAll(`.v5-announce-swiper-slide-${index+1} .countdown`)
                els.forEach(el => {
                    if (!el) return;
                    this.countTime(item.end_ts, el, function() {
                        el && el.remove();
                    })
                })
            })
        }
        countTime(target, element, callback){
            const now = this._baseServerTime ? (this._baseServerTime + (Date.now() - this._clientStart)) : Date.now();
            let leftTime = target - now, d, h, m, s;
            if (leftTime >= 0) {
                d = Math.floor(leftTime / 1000 / 60 / 60 / 24);
                h = Math.floor(leftTime / 1000 / 60 / 60 % 24);
                m = Math.floor(leftTime / 1000 / 60 % 60);
                s = Math.floor(leftTime / 1000 % 60);

                if (element) {
                    element.querySelector('._days').innerText = String(d).padStart(2, "0");
                    element.querySelector('._hours').innerText = String(h).padStart(2, "0");
                    element.querySelector('._mins').innerText = String(m).padStart(2, "0");
                    element.querySelector('._secs').innerText = String(s).padStart(2, "0")
                }
                const drift = Date.now() % 1000;
                const next = 1000 - drift;
                setTimeout(() => {
                    this.countTime(target, element, callback)
                }, next)
            } else {
                callback && callback()
            }
        }
    }
    customElements.define('jky-v5-announment-bar', JkyV5AnnounmentBar);
}