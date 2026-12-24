(function () {
  var el = document.querySelector('[data-article-template][data-redirect-url]');
  if (!el) return;

  var raw = (el.getAttribute('data-redirect-url') || '').trim();
  if (!raw) return;

  var target = raw;
  if (!(target.indexOf('http://') === 0 || target.indexOf('https://') === 0 || target.indexOf('/') === 0)) {
    target = '/' + target;
  }

  try {
    var resolvedUrl = new URL(target, window.location.origin);
    if (resolvedUrl.protocol !== 'http:' && resolvedUrl.protocol !== 'https:') return;
    if (resolvedUrl.href === window.location.href) return;
    window.location.replace(resolvedUrl.href);
  } catch (e) {
    if (target.indexOf('/') === 0) window.location.replace(target);
  }
})();
