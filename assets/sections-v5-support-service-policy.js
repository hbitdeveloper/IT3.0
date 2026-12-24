;(function () {
  function initServicePolicyTracking(root) {
    if (!root || root.dataset.repairNavGaLoaded === 'true') return

    root.dataset.repairNavGaLoaded = 'true'
    root.querySelectorAll('.v5-support-service-policy__button-wrap jds-button').forEach(function (button) {
      button.addEventListener('click', function () {
        const item = button.closest('.v5-support-service-policy__item')
        const position = item?.querySelector('.v5-support-service-policy__item-title')?.textContent.trim() || ''
        const buttonName = button.textContent.trim()

        gaPushDataLayer('repair_service_page_user_clicks', {
          module: 'repair nav',
          position,
          button_name: buttonName
        })
      })
    })
  }

  function initAll() {
    document.querySelectorAll('.v5-support-service-policy:not(.v5-support-contact-us)').forEach(initServicePolicyTracking)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll)
  } else {
    initAll()
  }
})()
