(function() {

function init() {
    var calculator = document.querySelector('.jky-v5 .popup-mode .pdp-calculator');
    if (!calculator) return;
    calculator.style.top = document.querySelector("header-v5").offsetHeight + 30 + 'px';
    var mask = document.querySelector('.jky-v5 .pdp-calculator-mask');

    function initProductSelector() {
        var productSelector = calculator.querySelector('.product-selector');
        if (!productSelector) return;

        var productItem = productSelector.querySelector('.product-name');
        var dropdownList = productSelector.querySelector('.product-dropdown-list');
        var arrowIcons = calculator.querySelectorAll('jds-icon');

        var errorTips = calculator.querySelector('.error-tips');
        var errorMsg = errorTips ? errorTips.getAttribute('data-error-message') || '' : '';
        var errorPlaceholder = errorTips ? errorTips.getAttribute('data-error-placeholder') || '' : '';

        if (productItem && dropdownList) {
            productItem.addEventListener('click', function () {
                arrowIcons.forEach(function (icon) {
                    icon.setAttribute('name', 'arrow-up');
                });
                dropdownList.style.display = 'block';
            });

            dropdownList.addEventListener('click', function (e) {
                var target = e.target && e.target.closest ? e.target.closest('.dropdown-item') : null;
                if (!target) return;

                arrowIcons.forEach(function (icon) {
                    icon.setAttribute('name', 'arrow-down');
                });

                var maxPower = target.getAttribute('data-max-power') || '';
                var acConsumption = target.getAttribute('data-ac-consumption') || '';
                var itemImage = target.getAttribute('data-image') || '';
                var itemTitle = target.getAttribute('data-short-name') || '';

                var input = document.querySelector('.power-inp');
                var inputValue = input ? input.value : '';
                var btnEnter = document.querySelector('.btn-enter');
                if (btnEnter) btnEnter.disabled = !inputValue;

                document.querySelectorAll('.pdp-calculator').forEach(function (el) {
                    el.setAttribute('data-capacity', target.getAttribute('data-capacity') || '');
                    el.setAttribute('data-efficiency', target.getAttribute('data-efficiency') || '');
                });

                if (input) {
                    input.setAttribute('max', maxPower);
                    input.setAttribute('data-max-power', maxPower);
                    input.setAttribute('data-ac_consumption', acConsumption);
                }

                if (errorTips) {
                    errorTips.textContent = errorMsg.replace(errorPlaceholder, maxPower + 'W');
                }

                var productImage = document.querySelector('.product-image');
                if (productImage) {
                    productImage.innerHTML = '';
                    var img = document.createElement('img');
                    img.src = itemImage;
                    img.alt = itemTitle;
                    productImage.appendChild(img);
                }

                var itemTitleEl = document.querySelector('.product-name .item-title');
                if (itemTitleEl) itemTitleEl.textContent = itemTitle;

                dropdownList.style.display = 'none';
                var enterBtnInCalc = calculator.querySelector('.btn-enter');
                if (enterBtnInCalc) enterBtnInCalc.click();
            });

            document.addEventListener('click', function (e) {
                var clickTarget = e.target;
                if (!clickTarget || !clickTarget.closest || clickTarget.closest('.product-selector')) return;
                dropdownList.style.display = 'none';
            });
        }
    }

    function togglePopup(toggle) {
        if (!mask) return;

        if (toggle) {
            document.body.style.overflow = 'hidden';
            mask.style.zIndex = '998';
            calculator.style.zIndex = '999';
            setTimeout(function () {
                mask.classList.add('fade-in');
                mask.classList.remove('fade-out');
                calculator.classList.add('fade-in');
                calculator.classList.remove('fade-out');
            }, 20);
            return;
        }

        calculator.classList.add('fade-out');
        mask.classList.add('fade-out');
        setTimeout(function () {
            calculator.classList.remove('fade-in', 'fade-out');
            mask.classList.remove('fade-in', 'fade-out');
            document.body.style.overflow = 'auto';
            mask.style.zIndex = '-1';
            calculator.style.zIndex = '-1';
        }, 300);
    }

    initProductSelector();
    var firstDropdownItem = calculator.querySelector('.dropdown-item');
    if (firstDropdownItem) firstDropdownItem.click();

    var openTrigger = document.querySelector('.jky-v5 .popup-mode .popup-title span');
    if (openTrigger) {
        openTrigger.addEventListener('click', function () {
            togglePopup(true);
        });
    }

    var closeTrigger = document.querySelector('.jky-v5 .popup-mode .top-title-part svg');
    if (closeTrigger) {
        closeTrigger.addEventListener('click', function () {
            togglePopup(false);
        });
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
})();
