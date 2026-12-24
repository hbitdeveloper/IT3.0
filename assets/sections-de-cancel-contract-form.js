(function () {
    const MANUAL_ORDER_VALUE = '__manual__';

    function getRequest() {
        const get = window.Jackery?.Utils?.get;
        return typeof get === 'function'
            ? get
            : null;
    }

    function getCustomerAddress() {
        const get = getRequest();
        if (!get) {
            return Promise.reject(new Error('Request utility is unavailable.'));
        }

        return get('/userapi/v1/address/base').then(response => response?.data || {});
    }

    function getCustomerOrders() {
        const get = getRequest();
        if (!get) {
            return Promise.reject(new Error('Request utility is unavailable.'));
        }

        return get('/userapi/v1/orders/goods', { orderStatus: '0,10,20', notFinancialStatus: 'refunded', beforeMonth: 12 }).then(response => {
            const orderList = Array.isArray(response?.data) ? response.data : [];

            return orderList.map(order => ({
                number: order.orderName || '',
                createdAt: order.createdAt || '',
                customer: {
                    name: [order.firstName, order.lastName].filter(Boolean).join(' '),
                    email: order.email || '',
                },
                products: Array.isArray(order.goodRespList)
                    ? order.goodRespList.map(product => ({
                        id: product.skuId,
                        sku: product.sku || '',
                        name: product.title || '',
                    }))
                    : [],
            }))
                .filter(order => order.number)
                .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        });
    }

    function initCancelContractForm(root) {
        if (!root || root.dataset.initialized === 'true') {
            return;
        }

        root.dataset.initialized = 'true';

        const verifyEmail = (str) => /^[A-Za-z0-9._%+!`#$^-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,8}$/.test(str);
        const dialog = root.querySelector('jds-dialog');
        const submitButton = root.querySelector('.J-de-cancel-contract-submit');
        const confirmButton = root.querySelector('.confirm-cancel');
        const agreeCheck = root.querySelector('#agree');
        const errorAgree = root.querySelector('#error-agree');
        const nameInput = root.querySelector('#Contact_Customer_Name');
        const emailInput = root.querySelector('#Contact_Customer_Email');
        const orderSelect = root.querySelector('#Cancel_Contract_Order_Select');
        const orderTrigger = orderSelect?.querySelector('.cancel-contract-order-select__trigger');
        const orderOptions = orderSelect?.querySelector('.cancel-contract-order-select__options');
        const orderInput = root.querySelector('#Contact_Customer_Message');
        const productInput = root.querySelector('#Contact_Customer_Product');
        const productSelect = root.querySelector('#Cancel_Contract_Product_Select');
        const productTrigger = productSelect?.querySelector('.cancel-contract-multiselect__trigger');
        const productOptions = productSelect?.querySelector('.cancel-contract-multiselect__options');
        const successMessage = root.dataset.successMessage;
        const errorMessage = root.dataset.errorMessage;
        const orderPlaceholder = root.dataset.orderPlaceholder;
        const manualOrderLabel = root.dataset.manualOrderLabel;
        const productPlaceholder = root.dataset.productPlaceholder;
        const allProductsLabel = root.dataset.allProductsLabel;
        let orders = [];
        let isSubmitting = false;

        if (!dialog || !submitButton || !confirmButton || !orderSelect || !orderTrigger || !orderOptions || !orderInput || !productInput || !productSelect || !productTrigger || !productOptions) {
            return;
        }

        function getOrderValue() {
            return orderSelect.dataset.value || '';
        }

        function setOrderValue(value, label) {
            orderSelect.dataset.value = value;
            orderTrigger.textContent = label || orderPlaceholder;
            orderOptions.querySelectorAll('.cancel-contract-order-select__option').forEach(option => {
                const isSelected = option.getAttribute('aria-disabled') !== 'true' && option.dataset.orderValue === value;
                option.setAttribute('aria-selected', String(isSelected));
            });
            orderTrigger.classList.remove('red');
        }

        function setManualMode(enabled) {
            orderInput.classList.toggle('cancel-contract-field--hidden', !enabled);
            productInput.classList.toggle('cancel-contract-field--hidden', !enabled);
            productSelect.classList.toggle('cancel-contract-field--hidden', enabled);
            orderInput.value = enabled ? '' : getOrderValue();
            productInput.value = '';
            closeProductSelect();
        }

        function closeOrderSelect() {
            orderSelect.classList.remove('is-open');
            orderTrigger.setAttribute('aria-expanded', 'false');
            orderOptions.classList.add('cancel-contract-field--hidden');
        }

        function closeProductSelect() {
            productSelect.classList.remove('is-open');
            productTrigger.setAttribute('aria-expanded', 'false');
            productOptions.classList.add('cancel-contract-field--hidden');
        }

        function updateProductValue() {
            const productCheckboxes = Array.from(productOptions.querySelectorAll('input[data-product-name]'));
            const selectedProducts = productCheckboxes.filter(checkbox => checkbox.checked);
            const allCheckbox = productOptions.querySelector('input[data-select-all]');

            if (allCheckbox) {
                allCheckbox.checked = productCheckboxes.length > 0 && selectedProducts.length === productCheckboxes.length;
                allCheckbox.indeterminate = selectedProducts.length > 0 && selectedProducts.length < productCheckboxes.length;
            }

            productInput.value = selectedProducts.map(checkbox => checkbox.dataset.productName).join(', ');
            productTrigger.textContent = selectedProducts.length
                ? selectedProducts.map(checkbox => checkbox.dataset.productName).join(', ')
                : productPlaceholder;
            productTrigger.classList.remove('red');
        }

        function renderProducts(products) {
            productOptions.replaceChildren();

            const createOption = (label, attributes) => {
                const option = document.createElement('div');
                option.className = 'cancel-contract-multiselect__option';
                option.tabIndex = 0;
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                Object.entries(attributes).forEach(([name, value]) => {
                    checkbox.dataset[name] = value;
                });
                const text = document.createElement('span');
                text.textContent = label;
                option.append(checkbox, text);
                return option;
            };

            productOptions.appendChild(createOption(allProductsLabel, { selectAll: 'true' }));
            products.forEach(product => {
                const label = product.name && product.sku ? `${product.name} (${product.sku})` : product.name || product.sku;
                productOptions.appendChild(createOption(label, { productName: label }));
            });
            updateProductValue();
        }

        function populateOrders(data) {
            orders = Array.isArray(data.orders) ? data.orders : [];
            orderOptions.replaceChildren();

            const createOrderOption = (value, label, disabled = false) => {
                const option = document.createElement('div');
                option.className = 'cancel-contract-order-select__option';
                option.tabIndex = disabled ? -1 : 0;
                option.dataset.orderValue = value;
                option.setAttribute('role', 'option');
                option.setAttribute('aria-selected', 'false');
                option.setAttribute('aria-disabled', String(disabled));
                option.textContent = label;
                orderOptions.appendChild(option);
            };

            createOrderOption('', orderPlaceholder, true);

            const dateFormatter = new Intl.DateTimeFormat(document.documentElement.lang || 'de-DE', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
            });
            orders.forEach(order => {
                createOrderOption(order.number, `${order.number} · ${dateFormatter.format(new Date(order.createdAt))}`);
            });
            createOrderOption(MANUAL_ORDER_VALUE, manualOrderLabel);
            setOrderValue('', orderPlaceholder);
        }

        function fillCustomerAddress(address) {
            const addressName = [address.firstName, address.lastName].filter(Boolean).join(' ').trim();

            if (addressName) nameInput.value = addressName;
            if (address.email) emailInput.value = address.email;
        }

        function fillCustomerDetailsFromOrders(orderList) {
            const latestOrderCustomer = orderList[0]?.customer || {};

            if (!nameInput.value.trim()) nameInput.value = latestOrderCustomer.name || '';
            if (!emailInput.value.trim()) emailInput.value = latestOrderCustomer.email || '';
        }

        function initializeCustomerData() {
            if (root.dataset.customerLoggedIn !== 'true') {
                orderSelect.classList.add('cancel-contract-field--hidden');
                populateOrders({ orders: [] });
                setOrderValue(MANUAL_ORDER_VALUE, manualOrderLabel);
                setManualMode(true);
                return;
            }

            orderSelect.classList.remove('cancel-contract-field--hidden');
            productSelect.classList.remove('cancel-contract-field--hidden');
            getCustomerAddress().then(fillCustomerAddress).catch(() => {});
            getCustomerOrders().then(orderList => {
                populateOrders({ orders: orderList });
                fillCustomerDetailsFromOrders(orderList);
            }).catch(() => {
                populateOrders({ orders: [] });
            });
        }

        orderTrigger.addEventListener('click', function () {
            const isOpen = orderSelect.classList.toggle('is-open');
            this.setAttribute('aria-expanded', String(isOpen));
            orderOptions.classList.toggle('cancel-contract-field--hidden', !isOpen);
        });

        orderOptions.addEventListener('click', function (event) {
            const option = event.target.closest('.cancel-contract-order-select__option');
            if (!option || option.getAttribute('aria-disabled') === 'true') return;

            const value = option.dataset.orderValue;
            setOrderValue(value, option.textContent);
            closeOrderSelect();
            const isManual = value === MANUAL_ORDER_VALUE;
            setManualMode(isManual);

            if (!isManual && value) {
                const selectedOrder = orders.find(order => order.number === value);
                orderInput.value = value;
                renderProducts(selectedOrder?.products || []);
                productSelect.classList.remove('cancel-contract-field--hidden');
            }
        });

        orderOptions.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            const option = event.target.closest('.cancel-contract-order-select__option');
            if (!option) return;
            event.preventDefault();
            option.click();
        });

        productTrigger.addEventListener('click', function () {
            const isOpen = productSelect.classList.toggle('is-open');
            this.setAttribute('aria-expanded', String(isOpen));
            productOptions.classList.toggle('cancel-contract-field--hidden', !isOpen);
        });

        productOptions.addEventListener('change', function (event) {
            const checkbox = event.target;
            if (checkbox.matches('input[data-select-all]')) {
                productOptions.querySelectorAll('input[data-product-name]').forEach(productCheckbox => {
                    productCheckbox.checked = checkbox.checked;
                });
            }
            updateProductValue();
        });

        productOptions.addEventListener('click', function (event) {
            if (event.target.matches('input')) return;
            const option = event.target.closest('.cancel-contract-multiselect__option');
            const checkbox = option?.querySelector('input');
            if (checkbox) checkbox.click();
        });

        productOptions.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            if (event.target.matches('input')) return;
            const option = event.target.closest('.cancel-contract-multiselect__option');
            const checkbox = option?.querySelector('input');
            if (!checkbox) return;
            event.preventDefault();
            checkbox.click();
        });

        document.addEventListener('click', function (event) {
            if (!orderSelect.contains(event.target)) closeOrderSelect();
            if (!productSelect.contains(event.target)) closeProductSelect();
        });

        initializeCustomerData();

        function checkCancelContractForm() {
            let checkStatus = true;

            if (agreeCheck && !agreeCheck.checked) {
                if (errorAgree) errorAgree.style.display = 'block';
                checkStatus = false;
            }

            function checkField(id, isEmail) {
                const el = root.querySelector(`#${id}`);
                if (!el) return;

                const val = el.value.trim();
                if (!val || (isEmail && !verifyEmail(val))) {
                    el.classList.add('red');
                    checkStatus = false;
                }
            }

            checkField('Contact_Customer_Name');
            checkField('Contact_Customer_Email', true);
            if (!productInput.value.trim()) {
                (getOrderValue() === MANUAL_ORDER_VALUE ? productInput : productTrigger).classList.add('red');
                checkStatus = false;
            }

            if (getOrderValue() === MANUAL_ORDER_VALUE) {
                checkField('Contact_Customer_Message');
            } else if (!getOrderValue()) {
                orderTrigger.classList.add('red');
                checkStatus = false;
            }

            return checkStatus;
        }

        function getCancelContractData() {
            const product = root.querySelector('#Contact_Customer_Product').value.trim();

            return {
                name: root.querySelector('#Contact_Customer_Name').value.trim(),
                email: root.querySelector('#Contact_Customer_Email').value.trim(),
                orderName: root.querySelector('#Contact_Customer_Message').value.trim(),
                goodsNameList: product.split(/[\n,]+/).map(item => item.trim()).filter(Boolean),
                zendeskType: 'cancel_contract',
            };
        }

        function resetCancelContractForm() {
            [
                'Contact_Customer_Name',
                'Contact_Customer_Email',
                'Contact_Customer_Product',
                'Contact_Customer_Message',
            ].forEach(id => {
                const el = root.querySelector(`#${id}`);
                if (el) {
                    el.value = '';
                    el.classList.remove('red');
                }
            });

            if (agreeCheck) agreeCheck.checked = false;
            if (errorAgree) errorAgree.style.display = 'none';
            setOrderValue(
                root.dataset.customerLoggedIn === 'true' ? '' : MANUAL_ORDER_VALUE,
                root.dataset.customerLoggedIn === 'true' ? orderPlaceholder : manualOrderLabel
            );
            closeOrderSelect();
            productTrigger.textContent = productPlaceholder;
            productTrigger.classList.remove('red');
            productOptions.replaceChildren();
            setManualMode(root.dataset.customerLoggedIn !== 'true');
            if (root.dataset.customerLoggedIn === 'true') {
                fillCustomerDetailsFromOrders(orders);
                getCustomerAddress().then(fillCustomerAddress).catch(() => {});
            }
        }

        if (agreeCheck) {
            agreeCheck.addEventListener('change', function () {
                if (errorAgree) errorAgree.style.display = this.checked ? 'none' : 'block';
            });
        }

        root.querySelectorAll('.J-customer-support input').forEach(input => {
            input.addEventListener('focus', function () {
                this.classList.remove('red');
            });
        });

        submitButton.addEventListener('click', function () {
            if (!checkCancelContractForm()) {
                const firstError = root.querySelector('.J-customer-support .red');
                if (firstError) {
                    const top = firstError.getBoundingClientRect().top + window.scrollY;
                    window.scrollTo({ top: top - 150, behavior: 'smooth' });
                }
                return;
            }

            const { name, email, orderName, goodsNameList } = getCancelContractData();

            root.querySelector('.name-label').textContent = name;
            root.querySelector('.email-label').textContent = email;
            root.querySelector('.order_number-label').textContent = orderName;
            root.querySelector('.product-label').textContent = goodsNameList.join(', ');
            dialog.setAttribute('open', true);
        });

        confirmButton.addEventListener('click', function () {
            if (isSubmitting) return;

            isSubmitting = true;
            this.classList.add('btn--loading');

            Jackery.Utils.post(`/osconsumerapi/contact/us/canclecontract/create`, getCancelContractData())
            .then(res => {
                window.pushSuccessMessage?.(successMessage || res.message);
                dialog.removeAttribute('open');
                resetCancelContractForm();
            })
            .catch(error => {
                window.pushErrorMessage?.(error?.message || errorMessage || 'Submission failed. Please try again.');
            })
            .finally(() => {
                isSubmitting = false;
                this.classList.remove('btn--loading');
            });
        });
    }

    function init() {
        document.querySelectorAll('.de-cancel-contract-form').forEach(initCancelContractForm);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
