const SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SRC;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error('Could not load Razorpay. Check the internet connection.')); };
    document.body.appendChild(script);
  });
}

/** Opens Razorpay. Resolves with the payment details, or null if the window was closed. */
export async function openCheckout({ keyId, orderId, amount }, description) {
  await loadScript();
  return new Promise((resolve) => {
    new window.Razorpay({
      key: keyId, order_id: orderId, amount, currency: 'INR', name: 'MiseMate', description,
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
      theme: { color: '#1f5c46' },
    }).open();
  });
}
