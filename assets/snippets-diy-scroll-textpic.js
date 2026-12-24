if (!customElements.get('jky-vertical-swiper')) {
    customElements.define('jky-vertical-swiper', class jkyVerticalSwiper extends HTMLElement {
        constructor() {
            super()
            this.playGround = this.querySelector(".container-textpic")
            this.len = this.querySelectorAll(".left img").length
            this.step = 1 / this.len
            this.isMobile = window.innerWidth < 1024
            this.disabled_scroll = this.hasAttribute("data-disabled-scroll")
            this.mb_spaceBetween = Number(this.getAttribute("mb_spaceBetween")) || 32

            this.init()

            if (this.disabled_scroll) {
                const first = this.querySelector(".right .slides-item")
                first && first.click()
            }
        }

        init() {
            setTimeout(() => {
                const el = document.querySelector(".produc-detail--content")
                if (el) el.style.overflow = "clip"
            }, 1200)

            if (!this.isMobile) {
                if (!this.disabled_scroll) {
                    this.updateStyles()
                    window.addEventListener('scroll', this.updateStyles.bind(this))
                }

                const that = this
                const items = this.querySelectorAll(".right .slides-item")

                items.forEach((item, index) => {
                    item.addEventListener("click", function () {

                        if (that.disabled_scroll) {
                            items.forEach(i => i.classList.remove("active"))
                            item.classList.add("active")

                            const imgs = that.querySelectorAll(".left img")
                            imgs.forEach(img => img.classList.remove("active"))
                            imgs[index]?.classList.add("active")
                            return
                        }

                        document.documentElement.style.scrollBehavior = "smooth"

                        if (index === 0) {
                            window.scrollTo(0, that.scrollStart + (that.scrollEnd - that.scrollStart) * 0.05)
                        } else {
                            const rate = Number(item.getAttribute("data-range-start")) || 0
                            window.scrollTo(0, that.scrollStart + (that.scrollEnd - that.scrollStart) * (rate + that.step / 2))
                        }

                        setTimeout(() => {
                            document.documentElement.style.scrollBehavior = "unset"
                        }, 200)
                    })
                })

                if (!this.disabled_scroll) {
                    items.forEach((item, index) => {
                        item.setAttribute("data-range-end", this.step * (index + 1))
                        item.setAttribute("data-range-start", this.step * index)
                    })
                }

            } else {
                this.swiper = new Swiper(this.querySelector(".jky-vertical-swiper"), {
                    slidesPerView: "auto",
                    loop: true,
                    spaceBetween: this.mb_spaceBetween / 750 * window.innerWidth,
                    navigation: {
                        nextEl: this.querySelector(".next-btn"),
                        prevEl: this.querySelector(".prev-btn")
                    },
                })

                this.observer = new IntersectionObserver((entries) => {
                    entries.forEach(entry => {
                        const btns = this.querySelectorAll(".swiper-btn")

                        if (entry.intersectionRatio >= 0.5) {
                            btns.forEach(btn => {
                                btn.classList.add("animate__bounceInUp")
                                btn.classList.remove("animate__bounceOut")
                            })
                        }

                        if (entry.intersectionRatio < 0.25) {
                            btns.forEach(btn => {
                                btn.classList.remove("animate__bounceInUp")
                                btn.classList.add("animate__bounceOut")
                            })
                        }
                    })
                }, { threshold: [0.25, 0.5] })

                this.observer.observe(this.querySelector(".mb-container"))
            }
        }

        createAnimation(xStart, xEnd, yStart, yEnd) {
            return function (x) {
                if (x <= xStart) return yStart
                if (x >= xEnd) return yEnd
                return yStart + ((x - xStart) / (xEnd - xStart)) * (yEnd - yStart)
            }
        }

        updateStyles() {
            const scrollY = window.scrollY
            this.playGroundRect = this.playGround.getBoundingClientRect()

            const playGroundTop = this.playGroundRect.top + scrollY
            const scrollStart = playGroundTop - window.innerHeight / 2 + 250
            const scrollEnd = playGroundTop + (this.playGroundRect.height - window.innerHeight + window.innerHeight / 2 - 250)

            this.scrollStart = scrollStart
            this.scrollEnd = scrollEnd
            this.scrollY = scrollY

            const opacityAnimation = this.createAnimation(scrollStart, scrollEnd, 0, 1)
            const rate = opacityAnimation(scrollY)

            const items = this.querySelectorAll(".right .slides-item")
            const imgs = this.querySelectorAll(".left img")

            items.forEach((item, index) => {
                const start = Number(item.getAttribute("data-range-start"))
                const end = Number(item.getAttribute("data-range-end"))

                if (rate >= 1) {
                    items.forEach(i => i.classList.remove("active"))
                    items[this.len - 1]?.classList.add("active")

                    imgs.forEach(img => img.classList.remove("active"))
                    imgs[this.len - 1]?.classList.add("active")
                    return
                }

                if (rate >= start && rate < end) {
                    items.forEach(i => i.classList.remove("active"))
                    item.classList.add("active")

                    imgs.forEach(img => img.classList.remove("active"))
                    imgs[index]?.classList.add("active")
                }
            })
        }
    })
}
