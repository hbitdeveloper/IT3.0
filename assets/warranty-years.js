if (!customElements.get("warranty-years")) {
  customElements.define(
    "warranty-years",
    class WarrantyYears extends HTMLElement {
      constructor() {
        super();
        this.lock = false;
        this.init();
      }
      init() {
        let lock = [];

        const countUp = (el, start, end, speed) => {
          let current = start;
          const interval = setInterval(() => {
            current += 1;
            let arr = current.toString().padStart(2, "0").split("");
            el.innerHTML = `<i>${arr[0]}</i><i>${arr[1]}</i>`;
            if (current >= end) {
              clearInterval(interval);
            }
          }, speed || 100);
        };
        const that = this;
        window.addEventListener("scroll", function () {
          let windowHeight = document.documentElement.clientHeight;
          let scrollBarTop =
            document.documentElement.scrollTop || document.body.scrollTop;
          let target = document.querySelectorAll(".numberJump");

          let targetCountUp = that.querySelector(".countUp");
          if (
            targetCountUp &&
            !that.lock &&
            that.offsetTop < windowHeight + scrollBarTop - windowHeight / 2
          ) {
            that.lock = true;
            countUp(
              that.querySelector(".countUp span"),
              +targetCountUp.dataset.countStart,
              +targetCountUp.dataset.countEnd,
            );
          }
        });
      }
    },
  );
}
