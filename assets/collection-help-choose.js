class NewcomerFindPower{
    constructor({el}) {
        this.DOM = {
            cls: el,
            el: document.querySelector(el)
        }
        if (!this.DOM.el) {
            return;
        }
        this.init();
    }
    init(){
        document.querySelectorAll(`${this.DOM.cls} .higher-btn`).forEach((button) => {
            button.addEventListener('click', function(){
                const popup = document.querySelector('.find-main-pop');
                if (popup) popup.style.display = 'block';
            
            // 弹窗图片懒加载   
            const findPopImage = document.querySelector(`.find-main-pop .image-lazy-loading`);
            if (findPopImage) {
                window?.loadingImage(findPopImage);
            }

                document.body.style.overflow = 'hidden';
            });
        });
        document.querySelectorAll('.pop-close-icon').forEach((closeIcon) => {
            closeIcon.addEventListener('click', function(){
                const popup = document.querySelector('.find-main-pop');
                if (popup) popup.style.display = 'none';
                document.body.style.overflow = 'auto';
            });
        })
    }
}
new NewcomerFindPower({el: '.newcomer-find-power'})

class NewcomerHigherOutput {
    constructor({el}) {
        this.DOM = {
            cls: el,
            el: document.querySelector(el)
        }
        if (!this.DOM.el) {
            return;
        }
        this.init();
    }
    init(){
        document.querySelectorAll(`${this.DOM.cls} .higher-btn`).forEach((button) => {
            button.addEventListener('click',function(){
                const popup = document.querySelector('.newcomer-main-pop');
                if (popup) popup.style.display = 'block';
                document.body.style.overflow = 'hidden';
                if(window.innerWidth < 1024) {
                    setTimeout(() => {
                        const outputBox = document.querySelector('.newcomer-main-pop .higher-output-box');
                        if (outputBox) outputBox.style.transform = 'translateY(0)';
                    }, 50);
                }
            });
        });
        document.querySelectorAll('.pop-close-icon').forEach((closeIcon) => {
            closeIcon.addEventListener('click',function(){
                const popup = document.querySelector('.newcomer-main-pop');
                if (popup) popup.style.display = 'none';
                document.body.style.overflow = 'auto';
                if(window.innerWidth < 1024) {
                    const outputBox = document.querySelector('.newcomer-main-pop .higher-output-box');
                    if (outputBox) outputBox.style.transform = 'translateY(100%)';
                }
            });
        });
    }
}
new NewcomerHigherOutput({el: '.newcomer-higher-output'})

class NewcomerCalculator {
    constructor(options = {}) {
        this.el = options.el || '.newcomer-calculator';
        this.root = null;
        this.maxPower = 0;
        this.acConsumption = 0;
        this.capacity = 0;
        this.productSelected = false;
        this.init();
    }

    setDisabled(element, disabled) {
        if (!element) return;
        element.disabled = !!disabled;
        if (disabled) {
            element.setAttribute('disabled', 'disabled');
        } else {
            element.removeAttribute('disabled');
        }
    }

    getDataValue(element, key) {
        if (!element) return '';
        const datasetKey = key.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        const datasetValue = element.dataset ? element.dataset[datasetKey] : undefined;
        if (datasetValue !== undefined) return datasetValue;
        return element.getAttribute(`data-${key}`) || '';
    }

    hideElement(element) {
        if (element) element.style.display = 'none';
    }

    showElement(element, display = 'block') {
        if (element) element.style.display = display;
    }

    init() {
        this.root = document.querySelector(this.el);
        if (!this.root) return;
        try {
            this.initProductSelector();
        } catch (error) {
            console.error(error);
        }

        // 初始化计算器功能
        this.initCalculator();
    }

    // 初始化产品选择器
    initProductSelector() {
        const productSelector = this.root.querySelector('.product-selector');
        const productItem = productSelector?.querySelector('.product-name');
        const dropdownList = productSelector?.querySelector('.product-dropdown-list');
        if (!productSelector || !productItem || !dropdownList) return;

        // 点击产品项显示/隐藏下拉列表
        productItem.addEventListener('click', () => {
            this.showElement(dropdownList, 'block');
        });

        // 点击下拉项选择产品
        dropdownList.addEventListener('click', (e) => {
            const selectedItem = e.target.closest('.dropdown-item');
            if (!selectedItem) return;

            const maxPower = this.getDataValue(selectedItem, 'max-power');
            const acConsumption = this.getDataValue(selectedItem, 'ac-consumption');
            const itemImage = this.getDataValue(selectedItem, 'image');
            const itemTitle = this.getDataValue(selectedItem, 'short-name');
            const itemEquipment = this.getDataValue(selectedItem, 'equipment');
            const itemCapacity = this.getDataValue(selectedItem, 'capacity');
            this.efficiency = this.getDataValue(selectedItem, 'efficiency');
            this.acConsumption = acConsumption;
            this.capacity = itemCapacity;
            this.maxPower = maxPower;
            this.productSelected = true;
            // 检查输入框是否有值，更新按钮状态
            const input = this.root.querySelector('.power-inp');
            const inputValue = input ? input.value : '';
            const btnEnter = this.root.querySelector('.btn-enter');
            this.setDisabled(btnEnter, !inputValue);

            // 更新输入框属性
            if (input) {
                input.setAttribute('max', maxPower);
                input.setAttribute('data-max-power', maxPower);
                input.setAttribute('data-ac_consumption', acConsumption);
            }

            const productImage = this.root.querySelector('.product-image');
            if (productImage) productImage.innerHTML = `<img src="${itemImage}" alt="${itemTitle}">`;
            const productTitle = this.root.querySelector('.product-name .item-title');
            if (productTitle) productTitle.textContent = itemTitle;

            // 更新产品规格信息 - 修正替换方法
            let formattedSpecs = itemEquipment;
            if (formattedSpecs) {
                formattedSpecs = formattedSpecs.replace('${capacity}', itemCapacity).replace('${power}', maxPower);
                const productSpecs = this.root.querySelector('.product-specs');
                if (productSpecs) productSpecs.textContent = formattedSpecs;
            }
            this.hideElement(dropdownList);
        });

        // 点击其他区域关闭下拉列表
        if (this.documentClickHandler) {
            document.removeEventListener('click', this.documentClickHandler);
        }
        this.documentClickHandler = (e) => {
            if (!e.target.closest('.product-selector')) {
                this.hideElement(dropdownList);
            }
        };
        document.addEventListener('click', this.documentClickHandler);
    }
    // 初始化计算器功能
    initCalculator() {
        const powerInp = this.root.querySelector('.power-inp');
        const btnEnter = this.root.querySelector('.btn-enter');
        const errorTips = this.root.querySelector('.error-tips');
        const errorText = this.getDataValue(errorTips, 'error-tip');
        const resultNumber = this.root.querySelector('.result-number');
        const btnTips = this.root.querySelector('.btn-tips');
        const hourText = (resultNumber?.textContent || '').split(' ')[1]; // 获取小时文本
        if (!powerInp || !btnEnter || !errorTips || !resultNumber || !btnTips) return;

        // 输入框获得焦点时添加active类
        powerInp.addEventListener('focus', function() {
            this.parentElement?.classList.add('active');
        });

        // 输入框失去焦点时移除active类
        powerInp.addEventListener('blur', function() {
            this.parentElement?.classList.remove('active');
        });

        // 输入框输入事件
        powerInp.addEventListener('input', throttle(() => {
            const inpVal = powerInp.value;
            const btnOnceShow = btnTips.getAttribute('data-once-show');

            // 只有在同时满足已选择产品和已输入功率值时才启用按钮
            if (inpVal && this.productSelected) {
                this.setDisabled(btnEnter, false);
                if (btnOnceShow === 'false') {
                    this.showElement(btnTips, 'block');
                    btnTips.setAttribute('data-once-show', 'true');
                }
            } else {
                this.setDisabled(btnEnter, true);
                this.hideElement(btnTips);
            }
        }, 300));

        // 计算函数
        const calculateRunningTime = () => {
            this.hideElement(btnTips);

            const currVal = powerInp.value;
            if (!currVal) {
                resultNumber.textContent = `2 ${hourText}`;
                this.hideElement(errorTips);
                return;
            }

            if (Number(currVal) > Number(this.maxPower)) {
                errorTips.textContent = errorText.replace('${power}', this.maxPower);
                this.showElement(errorTips, 'block');
                return;
            }

            this.hideElement(errorTips);
            const result = window.Jackery.Utils.getRunningTime(
                Number(currVal),
                Number(this.capacity),
                Number(this.efficiency),
                Number(this.acConsumption)
            );
            // 使用CountUp实现数字动画效果
            this.countUpAnimation('result-number', result, hourText);
        };

        // 等号按钮点击事件
        btnEnter.addEventListener('click', calculateRunningTime);

        // 回车键触发计算
        powerInp.addEventListener('keypress', function(event) {
            if (event.which === 13) {
                calculateRunningTime();
            }
        });

        // 视口滚动时检测输入框是否在视口内
        window.addEventListener('scroll', throttle(function() {
            if (window.Jackery && window.Jackery.Utils && window.Jackery.Utils.isElementInViewport(powerInp)) {
                powerInp.focus();
            } else {
                powerInp.blur();
            }
        }, 300));
    }

    // 数字动画效果
    countUpAnimation(elementClass, result, decimalPlaces = 1) {
        const element = this.root?.querySelector(`.${elementClass}`);
        const numElement = element?.querySelector('.result-num');
        if (!numElement) return;

        const options = {
            decimalPlaces: decimalPlaces,
            duration: 1
        };

        if (Shopify?.currency?.active === 'EUR') {
            options.separator = '.';
            options.decimal = ',';
        }
        const uniqueId = `countup-${Math.random().toString(36).slice(2, 11)}`;
        numElement.setAttribute('id', uniqueId);

        const numVal = new CountUp(uniqueId, 0, Number(result), 0, 1.2, options);
        if (!numVal.error) {
            numVal.start();
        } else {
            console.error(numVal.error);
        }
    }
}
new NewcomerCalculator({el: '.newcomer-calculator'})
