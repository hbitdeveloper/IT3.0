document.addEventListener("DOMContentLoaded", function () {
    loadCSS(pageInfo.__webpack_public_path__ + 'photoswipe.css');
    const galleryElements = document.querySelectorAll(".pswp-gallery-faq a");
    const images = document.querySelectorAll(".pswp-gallery-faq a img");
    let domWidth = document.body.scrollWidth;
    const fullImage = document.getElementById("fullImage");
    if (domWidth < 1024) {
        images.forEach(image => {
        image.addEventListener("click", function (event) {
            event.preventDefault();
            fullImage.src = image.src;
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                overlay.style.background = "rgb(0, 0, 0)"
            }
            overlay.style.display = "flex";
        });
        });

        // 点击背景关闭
        overlay.addEventListener("click", function () {
        overlay.style.display = "none";
        });

    } else {

        galleryElements.forEach((element, index) => {

        element.addEventListener("click", (event) => {
            event.preventDefault();

            const galleryItems = Array.from(galleryElements).map((el) => {
            const img = el.querySelector("img"); // 获取 <a> 内的 <img>
            return {
                src: img ? img.getAttribute("src") : el.getAttribute("href"), // 如果有 <img>，使用 <img> 的 src，否则用 <a> 的 href
                w: parseInt(el.getAttribute("data-pswp-width")) || 1200, // 备用宽度
                h: parseInt(el.getAttribute("data-pswp-height")) || 800  // 备用高度
            };
            });

            const closeSVGString = `<svg width="32" class="svg-close-btn" height="32" viewBox="0 0 32 32" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
                                            <title>X备份 10</title>
                                            <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                                                <g transform="translate(-1824.000000, -32.000000)">
                                                    <g transform="translate(1824.000000, 32.000000)">
                                                        <rect x="0" y="0" width="32" height="32"></rect>
                                                        <g transform="translate(6.000000, 6.000000)" fill="#666666" fill-rule="nonzero">
                                                            <path d="M0.392826504,19.6093163 C0.563203835,19.7796143 0.763647752,19.8948159 0.994158258,19.9549211 C1.22466876,20.0150263 1.45768482,20.0150263 1.69320642,19.9549211 C1.92872803,19.8948159 2.13167749,19.7796143 2.30205482,19.6093163 L9.99910127,11.9008264 L17.711181,19.6093163 C17.8815583,19.7796143 18.0820023,19.8948159 18.3125128,19.9549211 C18.5430233,20.0150263 18.7735338,20.0150263 19.0040443,19.9549211 C19.2345548,19.8948159 19.4349987,19.7796143 19.605376,19.6093163 C19.7857756,19.4390183 19.9035364,19.2361633 19.9586584,19.0007513 C20.0137805,18.7653393 20.0137805,18.5324318 19.9586584,18.3020285 C19.9035364,18.0716253 19.7857756,17.8712747 19.605376,17.7009767 L11.9083296,9.99248685 L19.605376,2.29902329 C19.7857756,2.12872527 19.9035364,1.92837466 19.9586584,1.69797145 C20.0137805,1.46756824 20.0137805,1.23466066 19.9586584,0.999248685 C19.9035364,0.763836714 19.7857756,0.560981718 19.605376,0.390683696 C19.4349987,0.220385675 19.2345548,0.105184072 19.0040443,0.0450788881 C18.7735338,-0.015026296 18.5430233,-0.015026296 18.3125128,0.0450788881 C18.0820023,0.105184072 17.8815583,0.220385675 17.711181,0.390683696 L9.99910127,8.09917355 L2.30205482,0.390683696 C2.13167749,0.220385675 1.92872803,0.105184072 1.69320642,0.0450788881 C1.45768482,-0.015026296 1.22466876,-0.015026296 0.994158258,0.0450788881 C0.763647752,0.105184072 0.563203835,0.220385675 0.392826504,0.390683696 C0.212426978,0.560981718 0.0946661765,0.763836714 0.039544099,0.999248685 C-0.0155779784,1.23466066 -0.0130724294,1.46756824 0.0470607459,1.69797145 C0.107193921,1.92837466 0.222449174,2.12872527 0.392826504,2.29902329 L8.10490625,9.99248685 L0.392826504,17.7009767 C0.222449174,17.8712747 0.107193921,18.0716253 0.0470607459,18.3020285 C-0.0130724294,18.5324318 -0.0155779784,18.7653393 0.039544099,19.0007513 C0.0946661765,19.2361633 0.212426978,19.4390183 0.392826504,19.6093163 Z"></path>
                                                        </g>
                                                    </g>
                                                </g>
                                            </g>
                                        </svg>`

            const pswp = new PhotoSwipe({
            dataSource: galleryItems,
            index: index,
            gallery: "#photo-enlarge-gallery-faq",
            arrowPrev: false,
            arrowNext: false,
            closeSVG: closeSVGString,
            children: "a",
            wheelToZoom: true,
            zoom: false,
            history: false,
            counter: false,
            bgOpacity: 1,
            });

            pswp.init();
        });
        });
    }
});