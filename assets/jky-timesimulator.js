if (!customElements.get("jky-timesimulator")) {
  customElements.define(
    "jky-timesimulator",
    class JkyTimesimulator extends HTMLElement {
      constructor() {
        super();
        this.maxpower = Number(this.getAttribute("data-maxpower"));
        this.capacity = Number(this.getAttribute("data-capacity"));
        this.efficiency = Number(this.getAttribute("data-efficiency"));
        this.acConsumption = Number(this.getAttribute("data-ac_consumption"));

        this.main_wrapper = this.querySelector(".time-simulator-wrapper");
        this.input_wrapper = this.querySelector(".simulator-input-wrapper input");
        this.number_wrapper = this.querySelector(".time-simulator-wrapper .number");

        if (!this.capacity) return;

        this.init();
      }
      init() {
        const that = this;

        this.input_wrapper.addEventListener("input", function () {
          const value = this.value;
          if (!value) {
            that.main_wrapper.classList.remove("error-show");
            return;
          }

          if (value) {
            if (that.maxpower && value > that.maxpower) {
              that.main_wrapper.classList.add("error-show");
            } else {
              that.main_wrapper.classList.remove("error-show");

              let result = window.Jackery.Utils.getRunningTime(
                Number(value),
                Number(that.capacity),
                Number(that.efficiency),
                Number(that.acConsumption),
              );
              that.number_wrapper.textContent = Number(result);
            }
          }
        });
      }
    },
  );
}