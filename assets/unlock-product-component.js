/**
 * 通过分享解锁产品图组件
 */
(function () {
    function getCurrentLocalePrefix() {
        const locale = String(window.Shopify?.locale || document.documentElement.lang || window.pageInfo?.lang || '')
            .toLowerCase()
            .split('-')[0];
        const firstPathSegment = (window.location.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();

        if (!locale || locale === 'en' || firstPathSegment !== locale) return '';
        return `/${firstPathSegment}`;
    }

    // 分享链接
    function getShareUrl() {
        const href = window.location.href;
        const localePrefix = getCurrentLocalePrefix();
        let country = window.Shopify.country.toLowerCase();
        if (country === "gb")
            country = "uk";
        const arr = ["us", "jp"];
        const com = country === "jp" ? "jp" : "com";
        let url = `https://demo-us.jackery.com${localePrefix}/pages/plus-series-event`;
        if (href.indexOf("demo") === -1) {
            url = `https://${arr.includes(country) ? "www" : country}.jackery.${com}${localePrefix}/pages/plus-series-event`;
        }
        return url;
    };
    var unlockProduct = {
        $mainContent: $('#MainContent'),
        $selector: $('.unlock-product-component'),

        $socialShare: $('.unlock-product-component .social-share'),
        $socialItem: $('.unlock-product-component .social-share .social-item'),
        $shareAlert: $('.unlock-product-component .share-alert'),
        $shareTipsAlert: $('.unlock-product-component .share-tips'),

        $sellingBox: $('.unlock-product-component .selling-points .product-box'),

        $stagePointBox: $('.unlock-product-component .stage-list .point-box'),
        $stageStart: $('.unlock-product-component .stage-list .stage-start'),
        $stageItem: $('.unlock-product-component .stage-list .stage-item'),
        $currShare: $('.unlock-product-component .stage-list .curr-share'),
        $progressBar: $('.unlock-product-component .stage-list .progress-bar'),

        currSocialName: '', // 当前分享的社交平台名称
        backersTotal: 10000, // 当前活动设置的分享阶段总数
        backersText: 'Backers', // backers文本
        addShareRecordAPI: '/osconsumerapi/consumer/act/add-share-record', // 新增分享记录API
        getShareTotalAPI: '/osconsumerapi/consumer/act/get-share-total', // 获取分享总数API
        sessionEmailData: '', //当前活动页订阅的邮箱
        sessionPhoneData: '', //当前活动页订阅的手机
        pageShareUrl: '', // 当前页分享链接
        enableShareUnlockFunc: false, // 是否启用分享解锁抽奖活动
        insShareSuccessText: '', // Ins分享成功提示文案
        isPC: true, // PC端
        init: function () {
            this.pageShareUrl = getShareUrl();
            this.enableShareUnlockFunc = this.$sellingBox.hasClass('lock');
            this.insShareSuccessText = this.$socialShare.data('ins-success-tips') || 'Copy successfully,open Instagram to post!';
            this.isPC = window.outerWidth > 1024;
            this.initRender();
            this.getMatchingAPI();
            this.componentInteractive();

            // 参与分享抽奖后，才开启获取分享总数来解锁各个阶段状态
            if (this.enableShareUnlockFunc) {
                this.getShareTotal();
            }

        },
        // 初始化数据渲染
        initRender: function () {
            let that = this;

            // 初始化分享进度
            that.backersText = that.$stagePointBox.data('backers-text');
            that.backersTotal = that.$stagePointBox.data('total');
            that.$stageItem.each(function () {
                let itemNum = $(this).data('num') || 0;
                let formartedNum = String(itemNum).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                let itemLeft = (itemNum * 100 / that.backersTotal).toFixed(0) + '%';

                let itemWidth = $(this).width();

                let itemLeftStyle = itemLeft !== '100%' ? `calc(${itemLeft} - ${itemWidth / 2 - 4}px)` : `calc(100% - ${itemWidth}px)`;
                $(this).find('.stage-num').text(formartedNum + ' ' + that.backersText)
                $(this).css({
                    'display': 'flex',
                    'left': itemLeftStyle
                });
            })

        },
        // 是否是PC终端
        isPCEnd: function () {
            return $(window).outerWidth() > 1024;
        },
        // 当前分享总数动态赋值展示
        showCurrShareDOM: function (currShareTotal) {
            let that = this;
            let formartedNum = String(currShareTotal).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            let currNum = currShareTotal / that.backersTotal;
            let itemLeft = (currNum * 100).toFixed(4) + '%';
            let endLeftVal = '';
            let itemContent = '';
            if (currNum < 1) {
                endLeftVal = itemLeft;
                itemContent = `${formartedNum} ${that.backersText}`;
            } else {
                endLeftVal = '100%';
                itemContent = `${formartedNum}`;
                that.$currShare.parent().addClass('end');
            };
            that.$progressBar.css('width', endLeftVal);
            that.$currShare.text(itemContent).parent().css('left', endLeftVal).show();

            // 阶段解锁
            that.$stageItem.each(function (i) {
                let itemNum = $(this).data('num') || 0;
                if (itemNum > 0) {
                    that.$stageStart.addClass('active');
                }
                if (currShareTotal >= itemNum) {
                    $(this).addClass('active')
                    // 识别对应阶段，并解锁相应图片
                    let stageName = $(this).data('name');
                    $(`.unlock-product-component .${stageName}`).addClass('stage-unlock');
                }
                if (currShareTotal >= that.backersTotal) {
                    $('.unlock-product-component .icon-lock').hide();
                }
            })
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
            this.addShareRecordAPI = this.host() + this.addShareRecordAPI;
            this.getShareTotalAPI = this.host() + this.getShareTotalAPI;
        },
        // 组件各个交互
        componentInteractive: function () {
            let that = this;
            
            // 窗口变化监听
            $(window).resize(function () {
                that.initRender();
            })
            // 订阅弹窗DOM移动到main节点平级，方便弹窗位置摆脱main节点的z-index值影响
            that.$mainContent.after(that.$shareAlert)

            // 分享时展示 提示弹窗
            that.$socialItem.click(function () {
                that.currSocialName = $(this).data('type');

                // Step1 先校验是否开启了分享抽奖功能
                if (that.enableShareUnlockFunc) {
                    // 校验是否已订阅了邮件
                    that.sessionEmailData = sessionStorage.getItem('plus-event-email-subscribe');

                    if (!that.sessionEmailData) {
                        // 未订阅邮件才展示提示弹窗
                        $('body .share-alert').show();
                    } else {
                        // 直接拉起对应社交平台分享
                        that.socialShareFunc(that.currSocialName);
                    }
                } else {
                    // 直接拉起对应社交平台分享
                    that.socialShareFunc(that.currSocialName);
                }

            })

            // 点击提示弹窗--只分享按钮
            $('body .share-alert').on('click', '.btn-share', function () {
                $('body .share-alert').hide();

                that.socialShareFunc(that.currSocialName);
            })

            // 点击弹窗-关闭icon或订阅按钮
            $('body .share-alert').on('click', '.icon-close', function () {
                $('body .share-alert').hide();
            })
            // 点击弹窗-订阅按钮
            $('body .share-alert').on('click', '.btn-subscribe', function () {
                $('body .share-alert').hide();
                that.scrollToFunc('event-subscribe-component')
            })


            // 解锁图片 展示交互
            $('.unlock-product-component .product-box .item-box').hover(function () {
                $(this).addClass('active');
                if (that.isPC) {
                    let itemImgWidth = $(this).find('.pc-img').width();

                    $(this).stop().animate({
                        width: itemImgWidth
                    }, 1000)
                } else {
                    let itemImgHeight = $(this).find('.mb-img').height();

                    $(this).stop().animate({
                        height: itemImgHeight
                    }, 1000)
                }

            }, function () {
                $(this).removeClass('active');
                if (that.isPC) {
                    $(this).stop().animate({
                        width: that.enableShareUnlockFunc ? '20%' : '25%'
                    }, 1000)
                } else {
                    $(this).stop().animate({
                        height: that.enableShareUnlockFunc ? '20%' : '25%'
                    }, 1000)
                }

            })


        },
        copyFunc: function (copyContent) {
            if (navigator.clipboard) {
                // clipboard api 复制
                navigator.clipboard.writeText(copyContent);
            } else {
                var textarea = document.createElement('textarea');
                document.body.appendChild(textarea);
                // 隐藏此输入框
                textarea.style.position = 'fixed';
                textarea.style.clip = 'rect(0 0 0 0)';
                textarea.style.top = '10px';
                // 赋值
                textarea.value = copyContent;
                // 选中
                textarea.select();
                // 复制
                document.execCommand('copy', true);
                // 移除输入框
                document.body.removeChild(textarea);
            }
        },
        /**
         * 社交分享方法调用
         * @param {string} type: 社交平台
         */
        socialShareFunc: function (type) {
            let shareUrl = this.getSocialShareAPI(type);

            if (type !== 'Instagram') {
                this.openWindows(shareUrl);
            } else {
                this.copyFunc(this.pageShareUrl);
                window.toast.success(this.insShareSuccessText, 5000);
            }
            // 调用分享记录接口
            this.addShareRecord();
        },
        openWindows: function (url) {
            window.open(
                url,
                "单独窗口",
                "height=300,width=600,top=30,left=20,toolbar=no,menubar=no,scrollbars=no,resizable=no,location=no,status=no"
            );
        },
        // 平滑滚动到具体组件位置
        scrollToFunc: function (clazz) {
            $('html, body').animate(
                {
                    scrollTop: $(`.${clazz}`).offset().top - 100,
                },
                1000
            );
        },
        /**
         * 各社交平台分享插件调用
         * @param {string} type 社交平台
         */
        getSocialShareAPI: function (type) {
            let url = '';
            let pageTitle = $("meta[property='og:title']").attr("content");
            const updateTime = Date.now();
            const endShareUrl = `${this.pageShareUrl}?t=${updateTime}`;
            switch (type) {
                case "Facebook":
                    url = 'https://www.facebook.com/sharer.php?u=' + encodeURIComponent(endShareUrl);
                    break;
                case "Twitter":
                    url = `https://twitter.com/intent/tweet?original_referer=${encodeURIComponent(this.pageShareUrl)}&ref_src=${encodeURIComponent("twsrc^tfw|twcamp^buttonembed|twterm^share|twgr^")}&text=${encodeURIComponent(pageTitle)}&url=${encodeURIComponent(`${endShareUrl}`)}`;
                    break;
                case "WhatsApp":
                    url = `https://api.whatsapp.com/send?text=${encodeURIComponent(endShareUrl)}`;
                    break;
                case "Line":
                    url = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(`${endShareUrl}`)}`;
                    break;
                default:
                    url = '';
                    break;
            }
            return url;
        },
        /**
         * 接口：获取此活动分享记录总数
         */
        getShareTotal: function () {
            let that = this;
            $.ajax({
                type: 'get',
                url: that.getShareTotalAPI + '?cr=' + window.Shopify.country,
                success: function (info) {
                    if (info.success) {
                        that.showCurrShareDOM(info.data);
                    }
                }
            });
        },
        /**
         * 接口：添加分享记录
         */
        addShareRecord: function () {
            let that = this;
            that.sessionPhoneData = sessionStorage.getItem('plus-event-phone-subscribe') || '';
            let data = {
                "email": that.sessionEmailData,
                "phone": that.sessionPhoneData,
                "channel": that.currSocialName,
                "cr": window.Shopify.country // 国别码
            }
            $.ajax({
                type: 'post',
                url: that.addShareRecordAPI,
                dataType: 'json',
                contentType: "application/json",
                timeout: 15000,
                data: JSON.stringify(data),
                success: function () {
                    console.log('分享记录成功')
                },
                error: function (err) {
                    console.error(err)
                }
            })

        }
    }
    $(function () {
        if (unlockProduct.$selector.length === 0) {
            return;
        }
        unlockProduct.init();
    })
})();
