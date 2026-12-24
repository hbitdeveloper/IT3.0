(function () {
  const credentialTextRoot = document.currentScript && document.currentScript.closest('.credential-text');

  document.addEventListener('DOMContentLoaded', function () {
    const credentialText = credentialTextRoot;
    if (!credentialText) return;

    const ANIMATION_DURATION = {
      DESKTOP: 4500,
      MOBILE: 1500
    };

    const animationDuration = window.innerWidth > 1023 ? ANIMATION_DURATION.DESKTOP : ANIMATION_DURATION.MOBILE;

    const handleAnimation = (immediate = false) => {
      if (!credentialText.classList.contains('changed')) {
        credentialText.classList.add('changed');
        setTimeout(() => {
          credentialText.classList.remove('changed');
        }, immediate ? 100 : animationDuration);
      }
    };

    const handleViewportCheck = () => {
      if (window.Jackery.Utils.isElementInViewport(credentialText)) {
        handleAnimation();
      }
      if (window.Jackery.Utils.isElementOutOfViewport(credentialText)) {
        credentialText.classList.remove('changed');
      }
    };

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    if (isMobile) {
      credentialText.addEventListener('touchstart', () => handleAnimation());
      credentialText.addEventListener('touchend', () => handleAnimation(true));
    } else {
      credentialText.addEventListener('mouseover', () => handleAnimation());
      credentialText.addEventListener('mouseleave', () => handleAnimation(true));
    }

    handleViewportCheck();
    window.addEventListener('scroll', handleViewportCheck);
  });
})();
