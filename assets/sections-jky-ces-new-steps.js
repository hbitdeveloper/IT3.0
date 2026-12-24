(function () {
  function initCesNewSteps() {
    function _scrollToTop(element, distance = 150) {
        if(!element) return;
        const rect = element.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const targetPosition = rect.top + scrollTop - distance;
        window.scrollTo({ top: targetPosition, behavior: 'smooth' });
    }
    document.querySelectorAll(".ces_step_modal_m .z-button-middle").forEach((btn) => {
      if (btn.dataset.cesNewStepsBound === 'true') return;
      btn.dataset.cesNewStepsBound = 'true';
      btn.addEventListener('click', function () {
        _scrollToTop(document.querySelector(".ces_step_main"), 120)
      })
    });
    document.querySelectorAll(".ces_step_modal_m .jky-image-preview-close").forEach((btn) => {
      if (btn.dataset.cesNewStepsBound === 'true') return;
      btn.dataset.cesNewStepsBound = 'true';
      btn.addEventListener('click', function () {
        const details = btn.closest('details');
        if (details) details.removeAttribute('open');
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCesNewSteps);
  } else {
    initCesNewSteps();
  }
})();
