/**
 * KV Banner Component组件
 */
(function () {
    let kvBanner = {
        $selector: $('.kv-banner-component'),
        $btn: $('.kv-banner-component .btn-link.btn-anchor'),
        sectionIdPrefix: '', // sections id属性值前缀
        init: function () {
            this.sectionIdPrefix = this.$selector.attr('id').split('__')[0] + '__';

            this.eleClickInteractive();
        },
        // 点击锚点item交互
        eleClickInteractive: function () {
            let that = this;
            this.$btn.each(function () {
                $(this).click(function (e) {
                    let anchor = $(this).data('anchor');
                    if (anchor) {
                        that.scrollToFunc(anchor);
                    }
                });
            });
        },
        // 平滑滚动到具体组件位置
        scrollToFunc: function (id) {
            let anchorId = this.sectionIdPrefix + id;
            $('html, body').animate(
              {
                  scrollTop: $(`#${anchorId}`).offset().top - 100,
              },
              1000
            );
        }
    };
    $(function () {
        if (kvBanner.$selector.length === 0) {
            return;
        }
        kvBanner.init();
    });
})();