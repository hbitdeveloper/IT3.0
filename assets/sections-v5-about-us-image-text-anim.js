function init() {
  document.querySelectorAll(".section-v5-about-us-image-text-anim").forEach(function(el) {
    const container = el.querySelector(".v-column-layout-container > .tile");
    if (container) {
      container.style.minHeight = `${container.offsetHeight + 1}px`;
    }
  });
}

if (document.readyState === "complete" || document.readyState === "interactive") {
  init();
} else {
  window.addEventListener("load", init);
}
