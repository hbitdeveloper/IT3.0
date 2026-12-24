document
  .querySelectorAll(".v5-index-banner-ga .swiper-slide a[href]")
  .forEach((a) => {
    a.addEventListener("click", function (e) {
      const slide = a.closest(".swiper-slide");
      const position = slide
        .querySelector(".blocks-content-heading .heading")
        ?.getAttribute("data-text");

      gaPushDataLayer("5.0_homepage_user_clicks", {
        position: position,
        module: "Standard Banner",
        button_name: "pic",
        link: a.href,
      });
    });
  });

// 给 slide 下面的 <jds-button> 加埋点
document
  .querySelectorAll(".v5-index-banner-ga .swiper-slide jds-button")
  .forEach((btn) => {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      const slide = btn.closest(".swiper-slide");
      const position = slide
        .querySelector(".blocks-content-heading .heading")
        ?.getAttribute("data-text");

      gaPushDataLayer("5.0_homepage_user_clicks", {
        position: position,
        module: "Standard Banner",
        button_name: btn.textContent.trim(),
        link: btn.href || "",
      });
    });
  });
