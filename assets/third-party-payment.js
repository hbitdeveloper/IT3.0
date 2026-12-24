function initUpcartTracking() {
  // 1. 获取外层 open 状态的 shadowHost
  const upcartHost = document.getElementById('upCart');
  if (!upcartHost || !upcartHost.shadowRoot) return false;

  const shadowRoot = upcartHost.shadowRoot;

  // 2. 在 open shadowRoot 内部监听点击事件（利用事件委托）
  shadowRoot.addEventListener('click', (event) => {
    const target = event.target;
    if (!target) return;

    // 3. 识别当前点击的是哪一个快捷支付的自定义标签 (Closed Shadow Host)
    const tagName = target.tagName.toLowerCase();
    const paymentNameByTag = {
      'shopify-paypal-button': 'PayPal',
      'shopify-google-pay-button': 'Google Pay',
      'shopify-apple-pay-button': 'Apple Pay',
      'shop-pay-wallet-button': 'Shop Pay',
      'shopify-amazon-pay-button': 'Amazon Pay',
      'shopify-venmo-button': 'Venmo',
    };

    const paymentName = paymentNameByTag[tagName];

    if (paymentName) {
      gaPushDataLayer('dynamic_checkout_click', {
        module: paymentName,
      });
    }
  });

  return true;
}

// 3. 安全的初始化策略：轮询检测 UpCart 节点是否生成
const injectTimer = setInterval(() => {
  if (initUpcartTracking()) {
    clearInterval(injectTimer); // 绑定成功后清除定时器
  }
}, 500);

// 5秒后自动清除，防止死循环
setTimeout(() => clearInterval(injectTimer), 5000);
