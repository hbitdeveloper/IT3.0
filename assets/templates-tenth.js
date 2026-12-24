document.addEventListener('DOMContentLoaded', function() {
    var tenth_page_banner_swiper = new Swiper('.tenth-page-swiper-container', {
      pagination: '.swiper-pagination',
      paginationClickable: true,
      spaceBetween: 10,
      loop: false,
      nextButton: '.tenth-page-swiper-container .swiper-button-next',
      prevButton: '.tenth-page-swiper-container .swiper-button-prev'
    })

    var tenth_voice_banner_swiper = new Swiper('.tenth-voice-swiper-container', {
      pagination: '.swiper-pagination',
      paginationClickable: true,
      spaceBetween: 0,
      loop: false,
      nextButton: '.tenth-voice-swiper-container .swiper-button-next',
      prevButton: '.tenth-voice-swiper-container .swiper-button-prev'
    })

    var tenth_page_product_swiper = new Swiper('.tenth-product-swiper-container', {
      pagination: '.swiper-pagination',
      paginationClickable: true,
      slidesPerView: isMobile() && window.screen.width < 1024 ? 2 : 3,
      spaceBetween: isMobile() && window.screen.width < 1024 ? 8 : 50,
      loop: false,
      nextButton: '.tenth-product-swiper .swiper-button-next',
      prevButton: '.tenth-product-swiper .swiper-button-prev'
    })

    function isMobile() {
      return navigator.userAgent.match(/(iPhone|iPod|Android|ios|SymbianOS|BlackBerry|webOS)/i)
    }

    // 点击播放视频
    let tenth_video = document.querySelector('#tenthVideo')
    tenth_video.addEventListener('click', function() {
      tenth_video.play()
    })

    // 点击分享INS
    document.querySelector('.J-tenth-ins').addEventListener('click', function() {
      window.open('https://www.instagram.com/p/Cj0DiI9vp5G/')
    })

    // 点击分享FB
    document.querySelector('.J-tenth-fb').addEventListener('click', function() {
      window.open('https://www.facebook.com/jackery.inc')
    })

    // 点击展示/收起十周年规则
    document.querySelector('.J-tenth-rule-btn').addEventListener('click', function() {
      if (this.textContent === '+') {
        document.querySelector('.J-tenth-rule-text').style.display = 'block'
        document.querySelector('.J-tenth-rule-btn').textContent = '-'
      }else {
        document.querySelector('.J-tenth-rule-text').style.display = 'none'
        document.querySelector('.J-tenth-rule-btn').textContent = '+'
      }
    })
    // 点击切换十周年产品
    let tenth_product = [
      {
        title: 'E300',
        id: 'E300',
        detail: '/products/explorer-300-portable-power-station',
        pcImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-product-E300.png?v=1665819663',
        mobImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-mob-product-E300.png?v=1665820267'
      },
      {
        title: 'E500',
        id: 'E500',
        detail: '/products/explorer-500w-portable-power-station',
        pcImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-product-E500.png?v=1665819663',
        mobImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-mob-product-E500.png?v=1665820267'
      },
      {
        title: 'E1000 PRO',
        id: 'E1000PRO',
        detail: '/products/explorer-1000-pro-portable-power-station',
        pcImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-product-E1000pro.png?v=1665819662',
        mobImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-mob-product-E1000pro.png?v=1665820267'
      },
      {
        title: 'E1500',
        id: 'E1500',
        detail: '/products/explorer-1500-portable-power-station',
        pcImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-product-E1500.png?v=1665819663',
        mobImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-mob-product-E1500.png?v=1665820267'
      },
      {
        title: 'E2000 PRO',
        id: 'E2000PRO',
        detail: '/products/explorer-2000-pro-portable-power-station',
        pcImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-product-E2000pro.png?v=1665819663',
        mobImg: 'https://cdn.shopify.com/s/files/1/0550/0524/9633/files/tenth-mob-product-E2000pro.png?v=1665820267'
      }
    ]
    let shopCommon = {
      isMobile: function() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
      }
    }
    if (location.pathname === '/pages/jackery-10th-anniversary') {
      let index = tenth_product.findIndex(v => v.id === 'E2000PRO')
      if (shopCommon.isMobile() && window.screen.width < 1024) {
        document.querySelector('.J-tenth-showProduct img').src = tenth_product[index].mobImg
      } else {
        document.querySelector('.J-tenth-showProduct img').src = tenth_product[index].pcImg
      }
    }

    // PC端点击切换十周年产品
    document.querySelectorAll('.J-tenth-tab .button').forEach(item => {
      item.addEventListener('click', function() {
        document.querySelectorAll('.J-tenth-tab .button').forEach((i) => i.classList.remove('active'))
        item.classList.add('active')
      
        let id = item.dataset.productId
        let index = tenth_product.findIndex(v => v.id === id)
        if (shopCommon.isMobile() && window.screen.width < 1024) {
          document.querySelector('.J-tenth-showProduct img').src = tenth_product[index].mobImg
        } else {
          document.querySelector('.J-tenth-showProduct img').src = tenth_product[index].pcImg
        }
        document.querySelector('.J-tenth-showProduct a').href = tenth_product[index].detail
      })
    })

    // MB端点击切换十周年产品
    document.querySelectorAll('.J-tenth-mob-tab .button').forEach(item => {
      item.addEventListener('click', function() {
        document.querySelectorAll('.J-tenth-mob-tab .button').forEach((i) => i.classList.remove('active'))
        item.classList.add('active')

        let id = item.dataset.productId
        let index = tenth_product.findIndex(v => v.id === id)

        document.querySelector('.J-tenth-showProduct img').src = tenth_product[index].mobImg
        document.querySelector('.J-tenth-showProduct a').href = tenth_product[index].detail
        document.querySelector('.J-mob-tab').style.display = 'none'
        document.querySelector('.J-tenth-down .down').style.display = 'inline'
        document.querySelector('.J-tenth-down .up').style.display = 'none'
      })
    })

    document.querySelector('.J-tenth-down').addEventListener('click', function() {
      if (document.querySelector('.J-tenth-down .down').style.display === 'none') {
        document.querySelector('.J-tenth-down .down').style.display = 'inline'
        document.querySelector('.J-tenth-down .up').style.display = 'none'
        document.querySelector('.J-mob-tab').style.display = 'none'
      } else {
        document.querySelector('.J-tenth-down .down').style.display = 'none'
        document.querySelector('.J-tenth-down .up').style.display = 'inline'
        document.querySelector('.J-mob-tab').style.display = 'block'
      }
    })
  })