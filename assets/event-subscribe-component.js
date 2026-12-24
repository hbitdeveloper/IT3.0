/**
 * 活动页面 邮箱+手机订阅组件
 */
(function () {
    let eventSubscribe = {
        $mainContent: $('#MainContent'),
        $selector: $('.event-subscribe-component'),
        $submitBtn: $('.event-subscribe .btn-submit'),
        $subscribeAlert: $('.event-subscribe-component .subscribe-alert'),
        $subscribeFooter: $('.event-subscribe-component .subscribe-footer'),
        $checkbox: $('.event-subscribe .checkbox-box .checkbox-original'),
        currEmail: '',
        currPhone: '',
        $countryAreaList: $('.event-subscribe .country-area-list'),

        $countryListBox: $('.event-subscribe .country-area-list .list-box'),
        $selecedAreaFlag: $('.event-subscribe .phone-box .selected-flag'),
        $changeArea: $('.event-subscribe .phone-box .change-area'),

        $selecedPhoneCr: $('.event-subscribe .phone-box .selected-item'),
        $selecedAreaNum: $('.event-subscribe .phone-box .country-area-num'),
        $countryAreaSearch: $('.event-subscribe .country-area-search'),

        selecedPhoneCr: 'US', // 表单所选国别码
        selecedAreaNum: '1', // 表单所选国家或地区对应号码
        eventSubscribeAPI: "/osconsumerapi/v1/notice/subscribe", // 活动页面邮箱/手机订阅接口
        init: function () {
            this.getMatchingAPI();
            this.getCountryDataAndRender();
            this.componentInteractive();
        },
        // 获取域名
        host: function () {
            switch (window.shopId) {
                case "9709262": case "60738666677": case "10015375438": case "56981160124":
                case "57272172741": case "60455780502": case "68984701213": case "69511053598":
                case "69224431898": case "69013700929": return "https://api.myjackery.com";
                default: return "https://demo-api.myjackery.com"
            }
        },
        // 获取匹配环境的API
        getMatchingAPI: function () {
            this.eventSubscribeAPI = this.host() + this.eventSubscribeAPI;
        },
        // 获取国家及其编码列表，并渲染
        getCountryDataAndRender: function () {
            this.initCountryDataList();
            this.areaSelectInteractive();
        },
        // 初始化国家或地区列表
        initCountryDataList: function () {
            this.initDefaultCountryArea();
            this.renderCountryArea(countryStaticDataList);
        },
        // 渲染国家或地区列表
        renderCountryArea: function (listData) {
            if (listData && listData.length === 0) {
                this.$countryAreaList.find('.no-data').show().siblings('.list-box').hide();
            } else {
                this.$countryAreaList.find('.no-data').hide().siblings('.list-box').show();
            }
            let str = '';
            listData.forEach(function (i) {
                str += `<div class="${this.selecedPhoneCr == i.iso ? 'country-item active' : 'country-item'}" data-code="${i.code}" data-iso="${i.iso}">${i.country}</div>`
            })
            this.$countryListBox.html(str);
        },
        // 初始化默认国家或地区
        initDefaultCountryArea: function () {
            const currCountry = countryStaticDataList.filter(function (i) {
                return i.iso === window.Shopify.country
            })
            if (currCountry.length > 0) {
                const options = {
                    iso: currCountry[0].iso || "",
                    flag: currCountry[0].iso ?
                        `https://cdn.shopify.com/static/images/flags/${currCountry[0].iso.toLowerCase()}.svg?width=32` : "",
                    code: currCountry[0].code || ""
                }
                // 表单所选国别码
                this.selecedPhoneCr = options.iso || 'US';
                // 表单所选国家或地区对应号码
                this.selecedAreaNum = options.code || '1';
                this.updateSelectCountryItem(options);
            }
        },
        // 更新当前选中的国家或地区
        updateSelectCountryItem: function (options) {
            this.$selecedAreaFlag.attr('src', options.flag);
            this.$selecedPhoneCr.text(options.iso);
            this.$selecedAreaNum.text(`+${options.code}`)
        },
        // 国家或地区选择交互
        areaSelectInteractive: function () {
            let that = this;
            that.$changeArea.click(function () {
                that.renderCountryArea(countryStaticDataList);
                $(this).toggleClass('active');
                that.$countryAreaList.toggle();
            })

            // 选择交互
            that.$countryListBox.on('click', '.country-item', function () {
                that.selecedPhoneCr = $(this).data('iso') || "US";
                that.selecedAreaNum = $(this).data('code') || "1";
                let options = {
                    iso: that.selecedPhoneCr,
                    flag: that.selecedPhoneCr ?
                        `https://cdn.shopify.com/static/images/flags/${that.selecedPhoneCr.toLowerCase()}.svg?width=32` : "",
                    code: that.selecedAreaNum
                }
                that.$countryAreaList.hide();
                that.$countryAreaSearch.val('');
                that.$changeArea.removeClass('active');
                that.updateSelectCountryItem(options);
            })

            // 搜索国家或地区
            that.$countryAreaSearch.bind("input propertychange", function (event) {
                const keyword = $(this).val().trim().toLocaleLowerCase() || ""
                let res = [];
                res = countryStaticDataList.filter(function (i) {
                    return i.country.toLocaleLowerCase().indexOf(keyword) !== -1 || i.iso.toLocaleLowerCase().indexOf(
                        keyword) !== -1
                })
                that.renderCountryArea(res);
            })

            // 点击其他区域隐藏国家/地区选择列表
            $(document).click(function (event) {
                let notChangeArea = !that.$changeArea.is(event.target) && that.$changeArea.has(event.target).length === 0;
                let notCountryAreaList = !that.$countryAreaList.is(event.target) && that.$countryAreaList.has(event.target).length === 0;
                if (notChangeArea && notCountryAreaList) {
                    that.$countryAreaList.hide();
                    that.$countryAreaSearch.val('');
                    that.$changeArea.removeClass('active');
                }
            })
        },

        // 组件各个交互
        componentInteractive: function () {
            let that = this;

            // 订阅弹窗和邮箱吸底DOM移动到main节点平级，方便弹窗位置摆脱main节点的z-index值影响
            that.$mainContent.after(that.$subscribeAlert);
            that.$mainContent.after(that.$subscribeFooter);

            // 订阅成功展示弹窗
            that.$submitBtn.click(function () {
                let sectionClass = $(this).data('section-class');
                let type = $(this).data('type');

                // 调用订阅接口
                that.subscribeFunc(sectionClass, type);

            })

            // 点击弹窗 关闭icon或弹窗的按钮
            $('body .subscribe-alert').on('click', '.icon-close,.btn-item', function () {
                $('body .subscribe-alert').hide();
            })

            // 监听协议勾选状态
            that.$checkbox.change(function () {
                let sectionClass = $(this).data('section-class');
                if (!$(this).is(':checked')) {
                    that.errorTipsFunc(sectionClass, 'checkbox', 'show');
                    return;
                } else {
                    that.errorTipsFunc(sectionClass, 'checkbox', 'hide');
                }
            })

            // 页面滚动监听，展示/隐藏 邮箱订阅吸底版块
            $(window).scroll(function () {
                let $subscribeFooter = $('.subscribe-footer');
                let domH = $(document).height();
                let windowH = $(window).height();
                let topVal = $(document).scrollTop();
                let footerTop = $('body footer').offset().top;
                if (topVal > domH / 2) {
                    $subscribeFooter.addClass('show');

                    // 页面滚动到底部时，隐藏吸底邮件订阅版块
                    if ((topVal == (domH - windowH)) || (topVal > footerTop + 100)) {
                        $subscribeFooter.removeClass('show')
                    }
                } else {
                    $subscribeFooter.removeClass('show');

                }
            })
        },
        /**
         * 校验表单
         * @param {string} sectionClass 区域版块class：subscribe-content/subscribe-footer
         * @param {string} subscribeType 类型：email/phone
         * @returns 表单校验状态 true/false
         */
        checkForm: function (sectionClass, subscribeType) {

            let $currEmailInp = $(`.${sectionClass} .email-box .box-inp`);
            let $currPhoneInp = $(`.${sectionClass} .phone-box .box-inp`);
            let $currCheckbox = $(`.${sectionClass} .checkbox-box .checkbox-original`);

            // 校验checkbox是否勾选
            if (!$currCheckbox.is(':checked')) {
                this.errorTipsFunc(sectionClass, 'checkbox', 'show');
                return false;
            }

            this.errorTipsFunc(sectionClass, 'checkbox', 'hide');

            if (subscribeType === 'email') {
                // 校验 邮箱是否非空
                this.currEmail = $currEmailInp.val().trim();
                if (!this.currEmail) {
                    this.errorTipsFunc(sectionClass, subscribeType, 'show');
                    return false;
                } else {
                    this.errorTipsFunc(sectionClass, subscribeType, 'hide');
                    return true;
                }
            } else {
                // 校验 手机是否非空
                this.currPhone = $currPhoneInp.val().trim();
                if (!this.currPhone) {
                    this.errorTipsFunc(sectionClass, subscribeType, 'show');
                    return false;
                } else {
                    this.errorTipsFunc(sectionClass, subscribeType, 'hide');
                    return true;

                }

            }
        },
        /**
         * 订阅功能
         * @param {string} sectionClass 区域版块class：subscribe-content/subscribe-footer
         * @param {string} subscribeType 类型：email/phone
         */
        subscribeFunc: async function (sectionClass, subscribeType) {
            let that = this;

            // 表单校验
            let flag = that.checkForm(sectionClass, subscribeType);
            if (!flag) {
                return;
            }

            let params = {
                "shopify_shop_id": window.shopId, // 店铺id
                "email": "",// 邮箱
                "tags": "plus series event" // 渠道标签
            }

            if (subscribeType === 'email') {
                params.email = this.currEmail;
            } else {
                params.phone_cr = that.selecedPhoneCr; //当前表单选择的国别码
                params.phone = that.selecedAreaNum + this.currPhone; // 拼接手机号
            }

            // 订阅接口调用
            if (window.JackeryVisitor) {
                params = await window.JackeryVisitor.enrich(that.eventSubscribeAPI, params);
            }
            $.ajax({
                type: 'post',
                url: that.eventSubscribeAPI,
                dataType: 'json',
                contentType: "application/json",
                timeout: 15000,
                data: JSON.stringify(params),
                success: function (info) {
                    if (info.code === 200) {
                        that.subscribeSuccessHandle(sectionClass, subscribeType);
                    } else {
                        that.errorTipsFunc(sectionClass, subscribeType, 'show');
                    }
                },
                error: function (err) {
                    console.error(err)
                }
            })

        },
        /**
         * 订阅成功后事件处理
         * @param {string} sectionClass 区域版块class：subscribe-content/subscribe-footer
         * @param {string} subscribeType 订阅类型：email/phone
         */
        subscribeSuccessHandle: function (sectionClass, subscribeType) {
            // 显示订阅成功弹窗
            $('body .subscribe-alert').show();
            let $btnBox = $('.subscribe-alert .alert-btns');
            // 小语种适配
            let btnBoxW = $btnBox.width();
            let flag;
            $btnBox.find('.btn-item').each(function (item) {
                if ($(this).width() > 0.5 * btnBoxW) {
                    flag = true
                }

            })
            if (flag) {
                $btnBox.addClass('more-width');
            }

            // 仅邮箱订阅成功时，保存订阅状态
            if (subscribeType === 'email') {
                let $currEmailInp = $(`.${sectionClass} .email-box .box-inp`);
                $currEmailInp.val('');
                sessionStorage.setItem('plus-event-email-subscribe', this.currEmail);
            } else {
                let $currPhoneInp = $(`.${sectionClass} .phone-box .box-inp`);
                $currPhoneInp.val('');
                sessionStorage.setItem('plus-event-phone-subscribe', this.selecedAreaNum + this.currPhone);
            }
            let $currCheckbox = $(`.${sectionClass} .checkbox-box .checkbox-original`);
            $currCheckbox.prop('checked', false);

            // 隐藏错误校验提示
            this.errorTipsFunc(sectionClass, subscribeType, 'hide');
        },
        /**
         * 错误提示
         * @param {string} sectionClass 区域版块class：subscribe-content/subscribe-footer
         * @param {string} subscribeType 订阅类型：email/phone/checkbox
         * @param {string} toggleType 显示/隐藏类型：show/hide
         */
        errorTipsFunc: function (sectionClass, subscribeType, toggleType) {
            let clazz = `.${sectionClass} .${subscribeType}-error-tips`;
            if (toggleType === 'show') {
                $(clazz).show();
            } else {
                $(clazz).hide();
            }
        }
    }
    $(function () {
        if (eventSubscribe.$selector.length === 0) {
            return;
        }
        eventSubscribe.init();
    })
})();
