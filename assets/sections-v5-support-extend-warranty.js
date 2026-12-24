
document.addEventListener("DOMContentLoaded", () => {

    if (!window.JackeryFlags) {
        window.JackeryFlags = {};
    }

    if (!window.JackeryFlags.v5ExtendWarrantyLoaded) {
        window.JackeryFlags.v5ExtendWarrantyLoaded = true;

        (function () {
            const init = function () {
                document.querySelectorAll('.js-ew-form').forEach(function (form) {
                    if (form.dataset.initialized === 'true') {
                        return;
                    }

                    form.dataset.initialized = 'true';

                    const headerHeight = document.querySelector("header-v5")?.offsetHeight || 60;

                    const config = {
                        pointsTipsTemplate: form.dataset.pointsTipsTemplate || '',
                        selectPlaceholder: form.dataset.selectPlaceholder || '',
                        countryRequired: form.dataset.countryRequired === 'true',
                        firstNameLabel: form.dataset.firstNameLabel || '',
                        companyNameLabel: form.dataset.companyNameLabel || '',
                        lastNameLabel: form.dataset.lastNameLabel || '',
                        emailLabel: form.dataset.emailLabel || '',
                        phoneLabel: form.dataset.phoneLabel || '',
                        orderIdLabel: form.dataset.orderIdLabel || '',
                        serialNumberLabel: form.dataset.serialNumberLabel || '',
                        productNameLabel: form.dataset.productNameLabel || '',
                        purchaseDateLabel: form.dataset.purchaseDateLabel || '',
                        remarkLabel: form.dataset.remarkLabel || '',
                        successTitle: form.dataset.successTitle || '',
                        successCopy: form.dataset.successCopy || '',
                        unactivatedCopyTemplate: form.dataset.unactivatedCopyTemplate || ''
                    };


                    const uploadInput = form.querySelector('.js-upload-input');
                    const uploadList = form.querySelector('.js-upload-list');
                    const uploadTrigger = form.querySelector('.js-upload-trigger');
                    const statusNode = form.querySelector('.js-form-status');
                    const submitWithoutActivationButton = form.querySelector('.js-submit-without-activation');
                    const submitButton = form.querySelector('.js-submit');
                    const mainChannelSelect = form.querySelector('.js-main-channel');
                    const subChannelSelect = form.querySelector('.js-sub-channel');
                    const subChannelWrap = form.querySelector('.js-sub-channel-wrap');
                    const countryWrap = form.querySelector('.js-country-wrap');
                    const orderIdWrap = form.querySelector('.js-order-id-wrap');
                    const serialWrap = form.querySelector('.js-serial-wrap');
                    const productNameWrap = form.querySelector('.js-product-name-wrap');
                    const purchaseDateWrap = form.querySelector('.js-purchase-date-wrap');
                    const uploadWrap = form.querySelector('.js-upload-wrap');
                    const lastNameWrap = form.querySelector('.js-last-name-wrap');
                    const countryInput = form.querySelector('[name="country"]');
                    const countryList = form.querySelector('.js-country-list');
                    const firstNameLabelText = form.querySelector('.js-first-name-label-text');
                    const orderIdLabelWrap = form.querySelector('.js-order-id-label-wrap');
                    const orderIdLabelText = form.querySelector('.js-order-id-label-text');
                    const serialLabelWrap = form.querySelector('.js-serial-label-wrap');
                    const productNameLabelText = form.querySelector('.js-product-name-label-text');
                    const sectionRoot = form.closest('.v5-extend-warranty-main');
                    const confirmPanel = sectionRoot.querySelector('.js-ew-confirm');
                    const successPanel = sectionRoot.querySelector('.js-ew-success');
                    const registerPanel = sectionRoot.querySelector('.js-ew-register-panel');
                    const successTitleNode = sectionRoot.querySelector('.js-ew-success-title');
                    const successCopyNode = sectionRoot.querySelector('.js-ew-success-copy');
                    const registerCopyNode = sectionRoot.querySelector('.js-ew-register-copy');
                    const confirmList = sectionRoot.querySelector('.js-ew-confirm-list');
                    const editButton = sectionRoot.querySelector('.js-ew-edit');
                    const confirmSubmitButton = sectionRoot.querySelector('.js-ew-confirm-submit');
                    const registerLoginButton = sectionRoot.querySelector('.js-ew-register-login');
                    const submitWithoutActivationButtonDefaultText = submitWithoutActivationButton.textContent;
                    const submitButtonDefaultText = submitButton.textContent;
                    const editButtonDefaultText = editButton ? editButton.textContent : '';
                    const confirmSubmitButtonDefaultText = confirmSubmitButton ? confirmSubmitButton.textContent : '';
                    const draftIdInput = form.querySelector('input[name="draft_id"]');
                    const maxFiles = parseInt(form.dataset.uploadMax || '3', 10);
                    const maxFileSize = parseInt(form.dataset.uploadSize || '10485760', 10);
                    let uploadedFiles = [];
                    let isBusy = false;
                    let pendingSubmitMode = '';
                    let loginReturnUrlOverride = '';

                    const currentRegion = window.pageInfo && window.pageInfo.cr ? window.pageInfo.cr : 'US';
                    const getWarrantyCardUtmTag = function () {
                        if (currentRegion !== 'US') {
                            return '';
                        }
                        const params = new URLSearchParams(window.location.search);
                        const utmSource = (params.get('utm_source') || '').trim();
                        const utmMedium = (params.get('utm_medium') || '').trim();
                        const utmCampaign = (params.get('utm_campaign') || '').trim();

                        let tags = ['warrantycard-register'];

                        if (utmSource) {
                            tags.push(`utm-source-${utmSource}`);
                        }
                        if (utmMedium) {
                            tags.push(`utm-medium-${utmMedium}`);
                        }
                        if (utmCampaign) {
                            tags.push(`utm-campaign-${utmCampaign}`);
                        }

                        return tags.join(',');
                    };
                    const warrantyCardUtmTag = getWarrantyCardUtmTag();
                    const euCountryCodes = ['IE', 'EE', 'AT', 'BG', 'BE', 'PL', 'DK', 'DE', 'FR', 'FI', 'CZ', 'HR', 'LV', 'LT', 'LU', 'RO', 'MT', 'PT', 'SE', 'CY', 'SK', 'SI', 'ES', 'GR', 'HU', 'IT', 'NL'];
                    const getCountryOptions = function () {
                        const optionsNode = document.getElementById('SupportCountryOptions-' + form.dataset.sectionId);

                        if (optionsNode && optionsNode.textContent.trim()) {
                            try {
                                const options = JSON.parse(optionsNode.textContent);
                                if (Array.isArray(options)) {
                                    return options;
                                }
                            } catch (error) {
                                console.error(error);
                            }
                        }

                        return window.JackerySupportCountryOptions || [];
                    };
                    const countryOptions = getCountryOptions().filter(function (item) {
                        return currentRegion !== 'EU' || euCountryCodes.indexOf(String(item.cr || '').toUpperCase()) >= 0;
                    });
                    const pointsTipsTemplate = config.pointsTipsTemplate;
                    const phoneInput = form.querySelector('[name="phone"]');
                    const phoneSelect = phoneInput ? phoneInput.closest('jky-phoneselect') : null;
                    const phoneLabelText = form.querySelector('.js-phone-label-text');
                    const acceptSmsInput = form.querySelector('[name="accept_sms"]');
                    const agreeSmsCheckbox = form.querySelector('[name="accept_sms_toggle"]');
                    const agreeSmsWrap = form.querySelector('.js-agree-sms-wrap');
                    const warrantyPointsNode = form.querySelector('.js-warranty-points');

                    if (currentRegion === 'EU' && phoneSelect) {
                        window.customElements.whenDefined('jky-phoneselect').then(function () {
                            phoneSelect.activeIso = 'DE';
                            phoneSelect.setAttribute('data-iso', '49');
                            phoneSelect.setAttribute('data-cr', 'DE');

                            const phoneCountry = phoneSelect.querySelector('.phone_select_prefix_country');
                            const phoneCode = phoneSelect.querySelector('.phone_select_prefix_code');
                            const phoneFlag = phoneSelect.querySelector('.phone_select_prefix_flag');
                            if (phoneCountry) {
                                phoneCountry.textContent = 'DE';
                            }
                            if (phoneCode) {
                                phoneCode.textContent = '49';
                            }
                            if (phoneFlag) {
                                phoneFlag.src = 'https://cdn.shopify.com/static/images/flags/de.svg?width=32';
                            }
                            if (Array.isArray(phoneSelect.list)) {
                                phoneSelect.renderMenu(phoneSelect.list);
                            }
                            if (typeof phoneSelect.updateInputPaddingLeft === 'function') {
                                phoneSelect.updateInputPaddingLeft();
                            }
                        });
                    }
                    const channelMap = {
                            "US": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon — Sold by Jackery": ["Amazon — Sold by Jackery"],
                              "Amazon — Sold by Amazon": ["Amazon — Sold by Amazon"],
                              "Walmart": ["Walmart"],
                              "eBay Jackery Official Store": ["eBay Jackery Official Store"],
                              "Harbor Freight Tools": ["Harbor Freight Tools"],
                              "The Home Depot": ["The Home Depot"],
                              "Costco": ["Costco"],
                              "Lowe's": ["Lowe's"],
                              "BestBuy": ["BestBuy"],
                              "B&H": ["B&H"],
                              "Camping World": ["Camping World"],
                              "Others": ["Others"]
                            },
                            "GB": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              "Offline Store": ["Hornbach", "Obeta", "Baohaus", "Obi", "Mediamarkt", "Saturn", "Euronics", "Expert", "Lidl", "Aldi", "Kaufland", "Others"],
                              "Others": ["Others"]
                            },
                            "CA": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              // 新增渠道
                              "Walmart": ["Walmart"],
                              "Costco Canada": ["Costco Canada"],
                              "Canadian Tire Corporation, Limited": ["Canadian Tire Corporation, Limited"],
                              "Sport Chek": ["Sport Chek"],
                              "Sports Experts": ["Sports Experts"],
                              "Craze Outdoors and Supply": ["Craze Outdoors and Supply"],
                              "Bigtent Outdoor Equipment Ltd": ["Bigtent Outdoor Equipment Ltd"],
                              "Gentec International": ["Gentec International"],
                              "VENTMERE LTD": ["VENTMERE LTD"],
                              "Tanguay inc / BMTC": ["Tanguay inc / BMTC"],
                              "Others": ["Others"]
                            },
                            "DE": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              "ManoMano": ["ManoMano"],
                              "Ebay": ["Ebay"],
                              "Otto": ["Otto"],
                              "Cdiscount": ["Cdiscount"],
                              "Mediamarkt&Saturn": ["Mediamarkt&Saturn"],
                              "Kaufland": ["Kaufland"],
                              "Autorisierte Wiederverkäufer": ["Expert", "AKKU SYS Akkumulator", "Foto Erhardt GmbH", "V2FUTURE B.V.", "WATTSTUNDE GmbH", "YIS Technik GmbH", "ASCENDEO France", "FORTECH AUTHORIZED DEALER", "Optamit GmbH", "U Powerstation Kft", "Corenbo BV", "Globex Handels GmbH", "Nital S.p.A.", "Solectric GmbH", "EET Group", "ATLANT PHOTO IMAGE, S.L.", "FNAC DIRECT", "A&C Systems NV", "Jovision Deutschland GmbH", "Andere"],
                              "Andere": ["Andere"]
                            },
                            "JP": {
                              "公式サイト": ["公式サイト"],
                              "Yahoo!": ["Yahoo!"],
                              "楽天": ["楽天"],
                              "アマゾン": ["Amazon — 販売元：Jackery"],
                              "TikTok": ["TikTok"],
                              "法人": ["法人"],
                              "店舗": ["家電量販店", "小売店", "ホームセンター", "カー用品"],
                              "その他": ["その他（当選品/コラボなど）"]
                            },
                            "AU": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              // "Ebay": ["Ebay"],
                              "Others": ["Others"]
                            },
                            "FR": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              "Autres": ["Autres"]
                            },
                            "IT": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              "Altro": ["Altro"]
                            },
                            "ES": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              "Otros": ["Otros"]
                            },
                            "EU": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              "Others": ["Others"]
                            },
                            "NL": {
                              "Jackery Website": ["Jackery Website"],
                              "Amazon": ["Amazon"],
                              "Others": ["Others"]
                            }
                          };
                    const offlineChannelMap = {
                            "US": ["Amazon — Sold by Amazon", "Walmart", "Harbor Freight Tools", "The Home Depot", "Costco", "Lowe's", "BestBuy", "B&H", "Camping World", "Others"],
                            "GB": ["Hornbach", "Obeta", "Baohaus", "Obi", "Mediamarkt", "Saturn", "Euronics", "Expert", "Lidl", "Aldi", "Kaufland", "Others"],
                            "CA": ["Walmart","Costco Canada","Canadian Tire Corporation, Limited","Sport Chek","Sports Experts","Craze Outdoors and Supply","Bigtent Outdoor Equipment Ltd","Gentec International","VENTMERE LTD","Tanguay inc / BMTC","Others"],
                            "DE": ["Expert", "AKKU SYS Akkumulator", "Foto Erhardt GmbH", "V2FUTURE B.V.", "WATTSTUNDE GmbH", "YIS Technik GmbH", "ASCENDEO France", "FORTECH AUTHORIZED DEALER", "Optamit GmbH", "U Powerstation Kft", "Corenbo BV", "Globex Handels GmbH", "Nital S.p.A.", "Solectric GmbH", "EET Group", "ATLANT PHOTO IMAGE, S.L.", "FNAC DIRECT", "A&C Systems NV", "Jovision Deutschland GmbH", "Andere"],
                            "JP": ["法人", "家電量販店", "小売店", "代理店経由", "その他（当選品/コラボなど）", "ホームセンター", "カー用品"],
                            "AU": ["Others"],
                            "FR": ["Autres"],
                            "IT": ["Altro"],
                            "ES": ["Otros"],
                            "EU": ["Others"],
                            "NL": ["Others"],
                          };
                    const orderFormatMap = {
                        'Amazon — Sold by Jackery': '(e.g: 123-1234567-1234567)',
                        "Amazon — 販売元：Jackery": "(例: 123-1234567-1234567)",
                        Walmart: '(e.g: WM-XXXXXXXXXXXXX)',
                        'eBay Jackery Official Store': '(e.g: XX-XXXXX-XXXXX)',
                        'Yahoo!': "(例: jackery-japan-100xxxxx)",
                        'TikTok': "(例: 5852**********6967)",
                        "楽天": "(例: 374756-2021xxxx-000xxxxxxx)",
                        "公式サイト": "(例: Jackery Japan-2022xxxxx)"
                    };
                    const jackeryWebsiteFormatMap = {
                        US: '(e.g: USXXXX)',
                        GB: '(e.g: UKXXXX)',
                        CA: '(e.g: CAXXXX)',
                        DE: '(e.g: DEXXXX)',
                        EU: '(e.g: EUXXXX)',
                        JP: "(例: Jackery Japan-2022xxxxx)",
                        AU: '(e.g: AUXXXXX)',
                        FR: '(e.g: FRXXXXX)',
                        IT: '(e.g: ITXXXXX)',
                        ES: '(e.g: ESXXXXX)',
                        NL: '(e.g: NLXXXXX)'
                    };

                    const copy = {
                        draftSuccess: form.dataset.draftSuccess || 'Submitted without activation successfully.',
                        submitSuccess: form.dataset.submitSuccess || 'Warranty registration submitted successfully.',
                        loadingSubmitWithoutActivation: form.dataset.loadingSave || 'Submitting without activation...',
                        loadingSubmit: form.dataset.loadingSubmit || 'Submitting...',
                        uploading: form.dataset.uploading || 'Uploading...',
                        fieldRequired: form.dataset.fieldRequired || 'This field is required.',
                        formInvalid: form.dataset.confirmAllFields || 'Please make sure all fields are filled in correctly.',
                        invalidEmail: form.dataset.invalidEmail || 'Please enter a valid email address.',
                        invalidPhone: form.dataset.invalidPhone || 'Please enter a valid phone number.',
                        privacyRequired: form.dataset.privacyRequired || 'Please accept the privacy policy before continuing.',
                        uploadLimit: form.dataset.uploadLimit || 'You can upload up to 3 images.',
                        uploadType: form.dataset.uploadType || 'Only JPG, JPEG, PNG, GIF, and WEBP files are supported.',
                        uploadSize: form.dataset.uploadSizeText || 'Each file must be smaller than 10MB.',
                        uploadDeleteFailed: form.dataset.uploadDeleteFailed || 'Failed to remove the uploaded file.'
                    };

                    const getApiBase = function () {
                        return window.pageInfo && window.pageInfo.api ? window.pageInfo.api : '';
                    };

                    const getHeaders = function () {
                        return {
                            'Content-Type': 'application/json',
                            cr: window.pageInfo && window.pageInfo.cr ? window.pageInfo.cr : 'US',
                            lang: window.pageInfo && window.pageInfo.lang ? window.pageInfo.lang : 'en'
                        };
                    };

                    const showToast = function (type, message) {
                        if (type === 'error' && typeof window.pushErrorMessage === 'function') {
                            window.pushErrorMessage(message);
                            return;
                        }

                        if (type === 'success' && typeof window.pushSuccessMessage === 'function') {
                            window.pushSuccessMessage(message);
                            return;
                        }

                        window.alert(message);
                    };

                    const setStatus = function (type, message) {
                        if (!message) {
                            return;
                        }
                        showToast(type === 'error' ? 'error' : 'success', message);
                    };

                    const clearStatus = function () {
                        if (!statusNode) {
                            return;
                        }
                        statusNode.className = 'form-status js-form-status';
                        statusNode.textContent = '';
                    };

                    const applySmsState = function () {
                        if (!acceptSmsInput || !phoneInput || !phoneLabelText) {
                            return;
                        }

                        const isSmsVisible = currentRegion !== 'JP';
                        const isSmsRequired = isSmsVisible && !!(agreeSmsCheckbox && agreeSmsCheckbox.checked);

                        if (agreeSmsWrap) {
                            toggleWrap(agreeSmsWrap, isSmsVisible);
                        }

                        acceptSmsInput.value = isSmsRequired ? '1' : '0';
                        setRequired('phone', isSmsRequired);
                        phoneLabelText.classList.toggle('must-field', isSmsRequired);
                    };

                    const setButtonsLoading = function (loading, action) {
                        isBusy = loading;
                        if (loading) {
                            submitWithoutActivationButton.setAttribute('disabled', '');
                            submitButton.setAttribute('disabled', '');
                            if (editButton) {
                                editButton.setAttribute('disabled', '');
                            }
                            if (confirmSubmitButton) {
                                confirmSubmitButton.setAttribute('disabled', '');
                            }
                        } else {
                            submitWithoutActivationButton.removeAttribute('disabled');
                            submitButton.removeAttribute('disabled');
                            if (editButton) {
                                editButton.removeAttribute('disabled');
                            }
                            if (confirmSubmitButton) {
                                confirmSubmitButton.removeAttribute('disabled');
                            }
                        }
                        uploadInput.disabled = loading || uploadedFiles.length >= maxFiles;
                        uploadTrigger.classList.toggle('is-disabled', uploadInput.disabled);

                        if (loading) {
                            submitWithoutActivationButton.textContent = action === 'submitWithoutActivation' ? copy.loadingSubmitWithoutActivation : submitWithoutActivationButtonDefaultText;
                            submitButton.textContent = action === 'submit' ? copy.loadingSubmit : submitButtonDefaultText;
                        } else {
                            submitWithoutActivationButton.textContent = submitWithoutActivationButtonDefaultText;
                            submitButton.textContent = submitButtonDefaultText;
                        }

                        if (editButton) {
                            editButton.textContent = editButtonDefaultText;
                        }
                        if (confirmSubmitButton) {
                            confirmSubmitButton.textContent = action === 'confirm' ? copy.loadingSubmit : confirmSubmitButtonDefaultText;
                        }
                    };

                    const apiRequest = async function (path, options) {
                        const response = await fetch(getApiBase() + path, {
                            method: options.method || 'GET',
                            headers: options.headers || getHeaders(),
                            credentials: 'include',
                            body: options.body ? JSON.stringify(options.body) : null
                        });

                        const result = await response.json();
                        if (!response.ok) {
                            throw new Error(result && result.message ? result.message : 'Network Error');
                        }
                        return result;
                    };

                    const getAwsSts = function () {
                        return apiRequest('/osconsumerapi/v1/aws/get-sts', { method: 'GET' });
                    };

                    const renderWarrantyPoints = function (warrantyPoint) {
                        if (!warrantyPointsNode) {
                            return;
                        }

                        if (!warrantyPoint) {
                            warrantyPointsNode.hidden = true;
                            warrantyPointsNode.innerHTML = '';
                            return;
                        }

                        warrantyPointsNode.hidden = false;
                        warrantyPointsNode.innerHTML = String(pointsTipsTemplate || '').replace('[POINTS]', String(warrantyPoint));
                    };

                    const loadWarrantyPoints = async function () {
                        if (!warrantyPointsNode) {
                            return;
                        }

                        try {
                            const shopListResult = await apiRequest('/userapi/v1/region/shop-lists-na?cr=' + encodeURIComponent(currentRegion), { method: 'GET' });
                            const shopId = shopListResult && shopListResult.data && shopListResult.data.current ? shopListResult.data.current.shop_id : '';
                            if (!shopId) {
                                renderWarrantyPoints(0);
                                return;
                            }

                            const pointResult = await apiRequest('/osconsumerapi/v1/point/rights/public/getRulePointAndIssueStatus?shopId=' + encodeURIComponent(shopId), { method: 'GET' });
                            if (pointResult && pointResult.code === 200) {
                                renderWarrantyPoints(pointResult.data && pointResult.data.warrantyPoint ? pointResult.data.warrantyPoint : 0);
                                return;
                            }
                            if (pointResult && pointResult.code !== 200 && pointResult.message) {
                                setStatus('error', pointResult.message);
                            }
                        } catch (error) {
                            if (error && error.message) {
                                setStatus('error', error.message);
                            }
                        }

                        renderWarrantyPoints(0);
                    };

                    const deleteFromS3 = async function (key) {
                        if (!key || !window.AWS) {
                            return;
                        }

                        const sts = await getAwsSts();
                        const data = sts.data || {};
                        const client = new window.AWS.S3({
                            accessKeyId: data.access_key_id,
                            secretAccessKey: data.secret_access_key,
                            sessionToken: data.session_token,
                            region: data.region
                        });

                        await client.deleteObject({
                            Bucket: data.bucket,
                            Key: key
                        }).promise();
                    };

                    const uploadToS3 = async function (file) {
                        const ext = (file.name.split('.').pop() || '').toLowerCase();
                        const key = 'support-warranty/' + Date.now() + '-' + Math.random().toString(16).slice(2) + '.' + ext;
                        const sts = await getAwsSts();
                        const data = sts.data || {};
                        const client = new window.AWS.S3({
                            accessKeyId: data.access_key_id,
                            secretAccessKey: data.secret_access_key,
                            sessionToken: data.session_token,
                            region: data.region
                        });

                        const result = await client.upload({
                            Bucket: data.bucket,
                            Key: key,
                            Body: file,
                            ContentType: file.type
                        }, {
                            partSize: Math.max(file.size, 5242880),
                            queueSize: Math.max(1, Math.ceil(file.size / 5242880)),
                            httpOptions: {
                                connectTimeout: 600000,
                                timeout: 600000
                            }
                        }).promise();

                        return {
                            key: result.Key || key,
                            url: result.Location || ('https://' + data.bucket + '/' + key),
                            name: file.name
                        };
                    };

                    const updateUploadState = function () {
                        uploadInput.disabled = isBusy || uploadedFiles.length >= maxFiles;
                        uploadTrigger.classList.toggle('is-disabled', uploadInput.disabled);
                    };

                    const setUploadLoading = function (loading) {
                        uploadTrigger.classList.toggle('is-uploading', loading);
                    };

                    const renderUploadList = function () {
                        uploadList.innerHTML = '';

                        uploadedFiles.forEach(function (file, index) {
                            const item = document.createElement('li');
                            item.className = 'upload-item';
                            item.innerHTML =
                                '<img src="' + file.url + '" alt="Uploaded proof">' +
                                '<button type="button" class="upload-remove" aria-label="Remove upload" data-index="' + index + '">&times;</button>' +
                                '<div class="upload-name"></div>';
                            item.querySelector('.upload-name').textContent = file.name || ('Proof ' + (index + 1));
                            uploadList.appendChild(item);
                        });

                        updateUploadState();
                    };

                    const clearFieldError = function (field) {
                        const container = field.closest('label') || field.closest('.label');
                        if (!container) {
                            return;
                        }
                        container.classList.remove('is-error');
                        const errorNode = container.querySelector('.field-error');
                        if (errorNode) {
                            errorNode.textContent = '';
                        }
                    };

                    const setFieldError = function (field, message) {
                        const container = field.closest('label') || field.closest('.label');
                        if (!container) {
                            return;
                        }
                        container.classList.add('is-error');
                        const errorNode = container.querySelector('.field-error');
                        if (errorNode) {
                            errorNode.textContent = message;
                        }
                    };

                    const clearUploadError = function () {
                        const uploadError = form.querySelector('.js-upload-error');
                        const uploadContainer = uploadError ? uploadError.closest('.label') : null;
                        if (uploadContainer) {
                            uploadContainer.classList.remove('is-error');
                        }
                        if (uploadError) {
                            uploadError.textContent = '';
                        }
                    };

                    const setUploadError = function (message) {
                        const uploadError = form.querySelector('.js-upload-error');
                        const uploadContainer = uploadError ? uploadError.closest('.label') : null;
                        if (uploadContainer) {
                            uploadContainer.classList.add('is-error');
                        }
                        if (uploadError) {
                            uploadError.textContent = message;
                        }
                    };

                    const validateField = function (field) {
                        clearFieldError(field);

                        if (field.closest('.is-hidden')) {
                            return true;
                        }

                        const value = field.type === 'checkbox' ? field.checked : String(field.value || '').trim();
                        const required = field.dataset.required === 'true';
                        const fieldType = field.dataset.type || field.type;

                        if (field.name === 'privacy_consent' && !field.checked) {
                            setFieldError(field, copy.privacyRequired);
                            return false;
                        }

                        if (required && !value) {
                            setFieldError(field, copy.fieldRequired);
                            return false;
                        }

                        if (!value) {
                            return true;
                        }

                        if (fieldType === 'email') {
                            const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
                            if (!emailValid) {
                                setFieldError(field, copy.invalidEmail);
                                return false;
                            }
                        }

                        if (fieldType === 'phone' && field.dataset.required === 'true') {
                            const phoneValue = String(value).replace(/[^\d+()-\s]/g, '');
                            if (phoneValue && phoneValue.replace(/[^\d]/g, '').length < 6) {
                                setFieldError(field, copy.invalidPhone);
                                return false;
                            }
                        }

                        return true;
                    };

                    const validateForm = function () {
                        let isValid = true;
                        clearUploadError();

                        form.querySelectorAll('[data-required], [data-type]').forEach(function (field) {
                            if (!validateField(field)) {
                                isValid = false;
                            }
                        });

                        if (form.dataset.showUpload === 'true' && !String(form.querySelector('[name="out_order_sn"]').value || '').trim() && uploadedFiles.length === 0) {
                            setUploadError(copy.fieldRequired);
                            isValid = false;
                        }

                        return {
                            isValid: isValid
                        };
                    };

                    const getFormPayload = function () {
                        const region = window.pageInfo && window.pageInfo.cr ? window.pageInfo.cr : 'US';
                        const phoneNumber = phoneInput ? (phoneInput.value || '').trim() : '';
                        const phoneCr = phoneSelect ? (phoneSelect.dataset.cr || '') : '';
                        const payload = {
                            channel: 'Support',
                            cr: region,
                            phone_cr: phoneCr.toLowerCase(),
                            country: region === 'JP' ? 'Japan' : (form.querySelector('[name="country"]').value || '').trim(),
                            first_name: (form.querySelector('[name="first_name"]').value || '').trim(),
                            last_name: (form.querySelector('[name="last_name"]').value || '').trim(),
                            email: (form.querySelector('[name="email"]').value || '').trim(),
                            phone: phoneNumber,
                            user_buy_at: (form.querySelector('[name="user_buy_at_visible"]').value || '').trim(),
                            main_purchase_channel: form.querySelector('[name="main_purchase_channel"]').value || '',
                            purchase_channel: form.querySelector('[name="purchase_channel"]').value || '',
                            serial_number: (form.querySelector('[name="serial_number"]').value || '').trim(),
                            out_order_sn: (form.querySelector('[name="out_order_sn"]').value || '').trim(),
                            product_name: (form.querySelector('[name="product_name"]').value || '').trim(),
                            accept_sms: agreeSmsCheckbox && agreeSmsCheckbox.checked ? 1 : 0,
                            need_register: 1,
                            order_tickets: uploadedFiles.map(function (item) {
                                return item.url;
                            }),
                            remark: (form.querySelector('[name="remark"]').value || '').trim(),
                            accept_email: form.querySelector('[name="subscribe_consent"]').checked ? 1 : 0
                        };

                        if (warrantyCardUtmTag && form.querySelector('[name="subscribe_consent"]').checked) {
                            payload.reg_tags = warrantyCardUtmTag;
                        }

                        if (draftIdInput.value) {
                            payload.draft_id = draftIdInput.value;
                        }

                        return payload;
                    };

                    const fillForm = function (data) {
                        if (!data) {
                            return;
                        }

                        const fields = [
                            'country',
                            'first_name',
                            'last_name',
                            'email',
                            'phone',
                            'main_purchase_channel',
                            'purchase_channel',
                            'serial_number',
                            'out_order_sn',
                            'product_name',
                            'remark',
                            'user_buy_at_visible'
                        ];

                        fields.forEach(function (name) {
                            const input = form.querySelector('[name="' + name + '"]');
                            if (input && typeof data[name] !== 'undefined' && data[name] !== null) {
                                input.value = data[name];
                                if (input.tagName === 'TEXTAREA') {
                                    const counter = input.parentElement.querySelector('.char-count');
                                    if (counter) {
                                        counter.textContent = input.value.length + '/' + input.getAttribute('maxlength');
                                    }
                                }
                            }
                        });

                        form.querySelector('[name="subscribe_consent"]').checked = !!data.accept_email;
                        if (agreeSmsCheckbox) {
                            agreeSmsCheckbox.checked = !!data.accept_sms;
                        }
                        applySmsState();
                        if (data.draft_id || data.id) {
                            draftIdInput.value = data.draft_id || data.id;
                        }

                        if (Array.isArray(data.order_tickets)) {
                            uploadedFiles = data.order_tickets.filter(Boolean).map(function (url, index) {
                                return {
                                    url: url,
                                    key: '',
                                    name: 'Proof ' + (index + 1)
                                };
                            });
                            renderUploadList();
                        }
                    };

                    const setRequired = function (fieldName, required) {
                        const field = form.querySelector('[name="' + fieldName + '"]');
                        if (!field) {
                            return;
                        }
                        if (required) {
                            field.setAttribute('data-required', 'true');
                        } else {
                            field.removeAttribute('data-required');
                            clearFieldError(field);
                        }
                    };

                    const toggleWrap = function (node, visible) {
                        if (!node) {
                            return;
                        }
                        node.classList.toggle('is-hidden', !visible);
                    };

                    const toggleFullWidth = function (node, fullWidth) {
                        if (!node) {
                            return;
                        }
                        node.classList.toggle('full', fullWidth);
                    };

                    const getSubChannels = function (mainChannel) {
                        const map = channelMap[currentRegion] || channelMap.US;
                        return map[mainChannel] || [];
                    };

                    const populateCountryOptions = function () {
                        if (!countryInput || !countryList) {
                            return;
                        }

                        countryList.innerHTML = '';
                        countryOptions.forEach(function (item) {
                            const option = document.createElement('li');
                            option.className = 'country-autocomplete-item';
                            option.setAttribute('data-value', item.name);
                            option.setAttribute('role', 'option');
                            option.setAttribute('aria-selected', 'false');
                            option.textContent = item.name;
                            countryList.appendChild(option);
                        });
                    };

                    const filterCountryOptions = function () {
                        if (!countryInput || !countryList) {
                            return;
                        }

                        const keyword = String(countryInput.value || '').trim().toLowerCase();
                        let visibleCount = 0;

                        Array.prototype.forEach.call(countryList.children, function (item) {
                            const text = String(item.getAttribute('data-value') || '').toLowerCase();
                            const matched = !keyword || text.indexOf(keyword) >= 0;
                            item.hidden = !matched;
                            item.classList.remove('is-active');
                            if (matched) {
                                visibleCount += 1;
                            }
                        });

                        countryList.hidden = visibleCount === 0;
                    };

                    const showCountryOptions = function () {
                        filterCountryOptions();
                        if (countryInput) {
                            countryInput.setAttribute('aria-expanded', 'true');
                        }
                    };

                    const hideCountryOptions = function () {
                        if (!countryList) {
                            return;
                        }
                        countryList.hidden = true;
                        if (countryInput) {
                            countryInput.setAttribute('aria-expanded', 'false');
                        }
                    };

                    const updateOrderFormat = function (purchaseChannel) {
                        let suffix = '';
                        if (purchaseChannel === 'Jackery Website') {
                            suffix = jackeryWebsiteFormatMap[currentRegion] || '';
                        } else {
                            suffix = orderFormatMap[purchaseChannel] || '';
                        }
                        orderIdLabelText.textContent = suffix ? config.orderIdLabel + ' ' + suffix : config.orderIdLabel;
                    };

                    const applyChannelState = function (preserveSubValue) {
                        const mainChannel = mainChannelSelect.value;
                        const subChannels = getSubChannels(mainChannel);
                        const currentSubValue = preserveSubValue ? subChannelSelect.value : '';
                        let purchaseChannel = '';

                        subChannelSelect.innerHTML = '<option value="">' + config.selectPlaceholder + '</option>';
                        subChannels.forEach(function (item) {
                            const option = document.createElement('option');
                            option.value = item;
                            option.textContent = item;
                            subChannelSelect.appendChild(option);
                        });

                        if (subChannels.length === 1) {
                            subChannelSelect.value = subChannels[0];
                            toggleWrap(subChannelWrap, false);
                        } else {
                            toggleWrap(subChannelWrap, subChannels.length > 1);
                            if (currentSubValue && subChannels.indexOf(currentSubValue) >= 0) {
                                subChannelSelect.value = currentSubValue;
                            } else {
                                subChannelSelect.value = subChannels[0] || '';
                            }
                        }

                        purchaseChannel = subChannelSelect.value || mainChannel;
                        const isOffline = (offlineChannelMap[currentRegion] || []).indexOf(purchaseChannel) >= 0;
                        const isJapanCorporate = currentRegion === 'JP' && mainChannel === '法人';
                        const isJapanProductMode = currentRegion === 'JP' && (mainChannel === '店舗' || mainChannel === '法人');
                        const showCountry = currentRegion !== 'JP';
                        const showProductName = isJapanProductMode || (isOffline && (currentRegion === 'US' || currentRegion === 'CA'));
                        const showPurchaseDate = isJapanProductMode;
                        const showUpload = isOffline || purchaseChannel === 'Walmart';
                        const hasOrderId = !!String(form.querySelector('[name="out_order_sn"]').value || '').trim();
                        const requireProductName = isJapanProductMode ? !hasOrderId : (isOffline && (currentRegion === 'US' || currentRegion === 'CA'));

                        if (!subChannelSelect.value && mainChannel) {
                            subChannelSelect.value = purchaseChannel;
                        }

                        toggleWrap(countryWrap, showCountry);
                        toggleFullWidth(countryWrap, subChannels.length > 1);
                        toggleFullWidth(productNameWrap, !isJapanProductMode);
                        toggleFullWidth(purchaseDateWrap, !isJapanProductMode);
                        toggleWrap(productNameWrap, showProductName);
                        toggleWrap(purchaseDateWrap, showPurchaseDate);
                        toggleWrap(uploadWrap, showUpload);
                        toggleWrap(lastNameWrap, currentRegion !== 'JP');
                        toggleWrap(agreeSmsWrap, currentRegion !== 'JP');

                        firstNameLabelText.textContent = isJapanCorporate ? config.companyNameLabel : config.firstNameLabel;

                        updateOrderFormat(purchaseChannel);
                        if (orderIdLabelWrap) {
                            orderIdLabelWrap.classList.toggle('must-field', !isOffline);
                        }
                        if (serialLabelWrap) {
                            serialLabelWrap.classList.toggle('must-field', isOffline && !isJapanCorporate);
                        }

                        setRequired('last_name', currentRegion !== 'JP');
                        setRequired('country', showCountry && config.countryRequired);
                        setRequired('out_order_sn', !isOffline);
                        setRequired('serial_number', isOffline && !isJapanCorporate);
                        setRequired('product_name', requireProductName);
                        setRequired('user_buy_at_visible', showPurchaseDate && !hasOrderId);
                        applySmsState();

                        if (!showUpload) {
                            clearUploadError();
                        }

                        form.dataset.isOffline = isOffline ? 'true' : 'false';
                        form.dataset.isJapanCorporate = isJapanCorporate ? 'true' : 'false';
                        form.dataset.showProductName = showProductName ? 'true' : 'false';
                        form.dataset.showPurchaseDate = showPurchaseDate ? 'true' : 'false';
                        form.dataset.showUpload = showUpload ? 'true' : 'false';
                    };

                    const renderConfirmList = function () {
                        if (!confirmList) {
                            return;
                        }

                        const payload = getFormPayload();
                        const primaryNameLabel = form.dataset.isJapanCorporate === 'true'
                            ? config.companyNameLabel
                            : config.firstNameLabel;
                        const phoneCountryCode = phoneSelect ? (phoneSelect.dataset.iso || '') : '';
                        const confirmPhone = payload.phone && phoneCountryCode ? '(+' + phoneCountryCode + ') ' + payload.phone : payload.phone;
                        const items = [
                            [primaryNameLabel, payload.first_name],
                            [config.emailLabel, payload.email],
                            [config.phoneLabel, confirmPhone],
                            [config.orderIdLabel, payload.out_order_sn],
                            [config.serialNumberLabel, payload.serial_number],
                            [config.remarkLabel, payload.remark]
                        ];

                        if (currentRegion !== 'JP') {
                            items.splice(1, 0, [config.lastNameLabel, payload.last_name]);
                        }

                        if (form.dataset.showProductName === 'true') {
                            items.splice(items.length - 1, 0, [config.productNameLabel, payload.product_name]);
                        }

                        if (form.dataset.showPurchaseDate === 'true') {
                            items.splice(items.length - 1, 0, [config.purchaseDateLabel, payload.user_buy_at]);
                        }

                        confirmList.innerHTML = items.map(function (item) {
                            return '<li><strong>' + item[0] + '</strong><span>' + (item[1] || '') + '</span></li>';
                        }).join('');
                    };

                    const enterConfirm = function (submitMode) {
                        pendingSubmitMode = submitMode;
                        renderConfirmList();
                        form.hidden = true;
                        confirmPanel.hidden = false;
                        clearStatus();
                        window.scrollTo({ top: confirmPanel.getBoundingClientRect().top + window.scrollY - 40 - headerHeight, behavior: 'smooth' });
                    };

                    const exitConfirm = function () {
                        pendingSubmitMode = '';
                        confirmPanel.hidden = true;
                        form.hidden = false;
                    };

                    const replaceDraftIdInUrl = function (draftId) {
                        const nextUrl = new URL(window.location.href);
                        if (draftId) {
                            nextUrl.searchParams.set('draft_id', draftId);
                        } else {
                            nextUrl.searchParams.delete('draft_id');
                        }
                        window.history.replaceState({}, '', nextUrl.toString());
                    };

                    const resetSubmittedForm = function () {
                        loginReturnUrlOverride = '';
                        form.reset();
                        draftIdInput.value = '';
                        uploadedFiles = [];
                        renderUploadList();
                        form.querySelectorAll('textarea[maxlength]').forEach(function (field) {
                            const counter = field.parentElement.querySelector('.char-count');
                            if (counter) {
                                counter.textContent = '0/' + field.getAttribute('maxlength');
                            }
                        });
                        if (window.pageInfo && window.pageInfo.cr) {
                            const resetCountry = countryOptions.find(function (item) {
                                return item.cr === window.pageInfo.cr;
                            });
                            if (resetCountry) {
                                form.querySelector('[name="country"]').value = resetCountry.name;
                            }
                        }
                        if (agreeSmsCheckbox) {
                            agreeSmsCheckbox.checked = false;
                        }
                        applySmsState();
                        replaceDraftIdInUrl('');
                    };

                    const showSuccessPanel = function (message) {
                        pendingSubmitMode = '';
                        loginReturnUrlOverride = '';
                        form.hidden = true;
                        confirmPanel.hidden = true;
                        if (registerPanel) {
                            registerPanel.hidden = true;
                        }
                        if (successTitleNode) {
                            successTitleNode.textContent = config.successTitle;
                        }
                        if (successCopyNode) {
                            successCopyNode.textContent = message || config.successCopy;
                        }
                        if (successPanel) {
                            successPanel.hidden = false;
                        }
                        window.scrollTo({ top: successPanel.getBoundingClientRect().top + window.scrollY - 40 - headerHeight, behavior: 'smooth' });
                    };

                    const showRegisterPanel = function (message) {
                        pendingSubmitMode = '';
                        loginReturnUrlOverride = pageInfo.account_url + '/account/overview';
                        draftIdInput.value = '';
                        replaceDraftIdInUrl('');
                        form.hidden = true;
                        confirmPanel.hidden = true;
                        if (successPanel) {
                            successPanel.hidden = true;
                        }
                        if (registerCopyNode) {
                            registerCopyNode.innerHTML = message || config.unactivatedCopyTemplate;
                        }
                        if (registerPanel) {
                            registerPanel.hidden = false;
                        }
                        window.scrollTo({ top: registerPanel.getBoundingClientRect().top + window.scrollY - 40 - headerHeight, behavior: 'smooth' });
                    };

                    const getLoginReturnUrl = function () {
                        const draftId = draftIdInput && draftIdInput.value ? String(draftIdInput.value).trim() : '';
                        return draftId ? (location.origin + location.pathname + '?draft_id=' + encodeURIComponent(draftId)) : (location.origin + location.pathname);
                    };

                    const openWarrantyLoginModal = function () {
                        const acts = ['warranty-register'];
                        if (warrantyCardUtmTag && form.querySelector('[name="subscribe_consent"]').checked) {
                            acts.push(warrantyCardUtmTag);
                        }
                        window.jackeryLoginApp && window.jackeryLoginApp.modalLogin({
                            return_url: loginReturnUrlOverride || getLoginReturnUrl(),
                            register_act: acts.join(',')
                        });
                    };

                    const handleRegisterResult = function (result, draft_id) {
                        if (!result) {
                            throw new Error('Failed to submit warranty registration.');
                        }

                        switch (result.code) {
                            case 200:
                                replaceDraftIdInUrl(draft_id);
                                resetSubmittedForm();
                                showSuccessPanel();
                                return true;
                            case 30008:
                                replaceDraftIdInUrl(draft_id);
                                if (currentRegion === 'JP') {
                                    setStatus('error', result.message || 'Failed to submit warranty registration.');
                                    return true;
                                }
                                throw new Error(result.message || 'Failed to submit warranty registration.');
                            case 30010:
                                replaceDraftIdInUrl(draft_id);
                                resetSubmittedForm();
                                showSuccessPanel(result.message || config.successCopy);
                                return true;
                            case 30011:
                                replaceDraftIdInUrl(draft_id);
                                showRegisterPanel(String(config.unactivatedCopyTemplate).replace('[COUPON]', result.data && result.data[0] ? '<em style="color:#fd5000">' + result.data[0] + '</em>': '') || result.message);
                                return true;
                            case 70000:
                            case 70001:
                                replaceDraftIdInUrl(draft_id);
                                openWarrantyLoginModal();
                                return true;
                            default:
                                replaceDraftIdInUrl('');
                                throw new Error(result.message || 'Failed to submit warranty registration.');
                        }
                    };

                    const loadDraft = async function () {
                        const params = new URLSearchParams(window.location.search);
                        const draftId = params.get('draft_id');
                        if (!draftId) {
                            return;
                        }

                        draftIdInput.value = draftId;

                        try {
                            const result = await apiRequest('/osconsumerapi/v1/order/warranty-draft-info', {
                                method: 'POST',
                                body: { id: draftId }
                            });

                            if (result && result.code === 200) {
                                if (result.data && result.data.first_name) {
                                    fillForm(result.data || {});
                                    applyChannelState(true);
                                    enterConfirm('active');
                                } else {
                                    draftIdInput.value = '';
                                    const cleanUrl = new URL(window.location.href);
                                    cleanUrl.searchParams.delete('draft_id');
                                    window.history.replaceState({}, '', cleanUrl.toString());
                                }
                            } else if (result && result.code !== 200) {
                                setStatus('error', result.message || 'Failed to load draft data.');
                            }
                        } catch (error) {
                            const message = error && error.message ? error.message : 'Failed to load draft data.';
                            setStatus('error', message);
                        }
                    };

                    const submitWithoutActivation = async function () {
                        clearStatus();
                        const validation = validateForm();
                        if (!validation.isValid) {
                            setStatus('error', copy.formInvalid);
                            return;
                        }

                        enterConfirm('submitWithoutActivation');
                    };

                    const submitForm = async function () {
                        clearStatus();
                        const validation = validateForm();
                        if (!validation.isValid) {
                            setStatus('error', copy.formInvalid);
                            return;
                        }

                        setButtonsLoading(true, 'submit');

                        try {
                            const payload = getFormPayload();
                            const checkResult = await apiRequest('/osconsumerapi/v1/order/register', {
                                method: 'POST',
                                body: Object.assign({}, payload, { only_check: 1, need_register: 1 })
                            });

                            if (checkResult && checkResult.code === 200) {
                                enterConfirm('active');
                                return;
                            }

                            const draftResult = await apiRequest('/osconsumerapi/v1/order/warranty-draft-add', {
                                method: 'POST',
                                body: payload
                            });

                            if (!draftResult || draftResult.code !== 200 || !draftResult.data || !draftResult.data.id) {
                                throw new Error(draftResult && draftResult.message ? draftResult.message : 'Failed to submit warranty registration.');
                            }

                            draftIdInput.value = draftResult.data.id;

                            const result = await apiRequest('/osconsumerapi/v1/order/register', {
                                method: 'POST',
                                body: Object.assign({}, getFormPayload(), {
                                    draft_id: draftResult.data.id,
                                    need_register: 1
                                })
                            });
                            handleRegisterResult(result, draftResult.data.id);
                        } catch (error) {
                            const message = error && error.message ? error.message : 'Failed to submit warranty registration.';
                            setStatus('error', message);
                        } finally {
                            setButtonsLoading(false, '');
                        }
                    };

                    const submitConfirm = async function () {
                        clearStatus();
                        setButtonsLoading(true, 'confirm');

                        try {
                            const payload = getFormPayload();
                            payload.need_register = pendingSubmitMode === 'submitWithoutActivation' ? 0 : 1;
                            const result = await apiRequest('/osconsumerapi/v1/order/register', {
                                method: 'POST',
                                body: payload
                            });

                            handleRegisterResult(result);
                        } catch (error) {
                            const message = error && error.message ? error.message : 'Failed to submit warranty registration.';
                            setStatus('error', message);
                        } finally {
                            setButtonsLoading(false, '');
                        }
                    };

                    form.querySelectorAll('textarea[maxlength]').forEach(function (field) {
                        const counter = field.parentElement.querySelector('.char-count');
                        if (!counter) {
                            return;
                        }
                        const max = parseInt(field.getAttribute('maxlength') || '0', 10);
                        const updateCount = function () {
                            counter.textContent = field.value.length + '/' + max;
                        };
                        field.addEventListener('input', updateCount);
                        updateCount();
                    });

                    form.querySelectorAll('input, select, textarea').forEach(function (field) {
                        field.addEventListener('input', function () {
                            clearFieldError(field);
                            clearStatus();
                        });
                        field.addEventListener('change', function () {
                            clearFieldError(field);
                            clearStatus();
                        });
                    });

                    mainChannelSelect.addEventListener('change', function () {
                        form.querySelector('[name="out_order_sn"]').value = '';
                        applyChannelState(false);
                    });

                    subChannelSelect.addEventListener('change', function () {
                        applyChannelState(true);
                    });

                    if (agreeSmsCheckbox) {
                        agreeSmsCheckbox.addEventListener('change', function () {
                            applySmsState();
                            validateField(phoneInput);
                        });
                    }

                    form.querySelector('[name="out_order_sn"]').addEventListener('input', function () {
                        applyChannelState(true);
                    });

                    uploadInput.addEventListener('change', async function (event) {
                        const file = event.target.files && event.target.files[0];
                        if (!file) {
                            return;
                        }

                        clearUploadError();
                        clearStatus();

                        if (uploadedFiles.length >= maxFiles) {
                            setUploadError(copy.uploadLimit);
                            uploadInput.value = '';
                            return;
                        }

                        const ext = (file.name.split('.').pop() || '').toLowerCase();
                        const allowed = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
                        if (allowed.indexOf(ext) === -1) {
                            setUploadError(copy.uploadType);
                            uploadInput.value = '';
                            return;
                        }

                        if (file.size > maxFileSize) {
                            setUploadError(copy.uploadSize);
                            uploadInput.value = '';
                            return;
                        }

                        setButtonsLoading(true, '');
                        setUploadLoading(true);

                        try {
                            const uploaded = await uploadToS3(file);
                            uploadedFiles.push(uploaded);
                            renderUploadList();
                            clearUploadError();
                            clearStatus();
                        } catch (error) {
                            const message = error && error.message ? error.message : copy.uploadType;
                            setUploadError(message);
                            setStatus('error', message);
                        } finally {
                            uploadInput.value = '';
                            setUploadLoading(false);
                            setButtonsLoading(false, '');
                        }
                    });

                    uploadList.addEventListener('click', async function (event) {
                        const removeButton = event.target.closest('.upload-remove');
                        if (!removeButton) {
                            return;
                        }

                        const index = parseInt(removeButton.getAttribute('data-index') || '-1', 10);
                        if (index < 0 || !uploadedFiles[index]) {
                            return;
                        }

                        const current = uploadedFiles[index];
                        uploadedFiles.splice(index, 1);
                        renderUploadList();
                        clearUploadError();

                        if (current.key) {
                            try {
                                await deleteFromS3(current.key);
                            } catch (error) {
                                console.error(error);
                                setStatus('error', copy.uploadDeleteFailed);
                            }
                        }
                    });

                    submitWithoutActivationButton.addEventListener('click', submitWithoutActivation);
                    submitButton.addEventListener('click', submitForm);
                    if (editButton) {
                        editButton.addEventListener('click', exitConfirm);
                    }
                    if (confirmSubmitButton) {
                        confirmSubmitButton.addEventListener('click', submitConfirm);
                    }
                    if (registerLoginButton) {
                        registerLoginButton.addEventListener('click', openWarrantyLoginModal);
                    }

                    if (countryInput && countryList) {
                        countryInput.addEventListener('focus', showCountryOptions);
                        countryInput.addEventListener('input', showCountryOptions);
                        countryInput.addEventListener('blur', function () {
                            window.setTimeout(hideCountryOptions, 120);
                        });
                        countryList.addEventListener('mousedown', function (event) {
                            const option = event.target.closest('.country-autocomplete-item');
                            if (!option) {
                                return;
                            }
                            countryInput.value = option.getAttribute('data-value') || '';
                            Array.prototype.forEach.call(countryList.children, function (item) {
                                item.setAttribute('aria-selected', item === option ? 'true' : 'false');
                            });
                            hideCountryOptions();
                            clearFieldError(countryInput);
                        });
                    }

                    populateCountryOptions();
                    if (window.pageInfo && window.pageInfo.cr) {
                        const currentCountry = countryOptions.find(function (item) {
                            return item.cr === window.pageInfo.cr;
                        });
                        if (currentCountry) {
                            form.querySelector('[name="country"]').value = currentCountry.name;
                        }
                    }
                    applySmsState();

                    const regionChannels = channelMap[currentRegion] || channelMap.US;
                    mainChannelSelect.innerHTML = '<option value="">' + config.selectPlaceholder + '</option>';
                    Object.keys(regionChannels).forEach(function (item) {
                        const option = document.createElement('option');
                        option.value = item;
                        option.textContent = item;
                        mainChannelSelect.appendChild(option);
                    });

                    loadWarrantyPoints();
                    loadDraft();
                    if (!mainChannelSelect.value) {
                        mainChannelSelect.value = '';
                    }
                    applyChannelState(false);
                    updateUploadState();
                });
            };

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', init);
            } else {
                init();
            }
        })();
    }

});
