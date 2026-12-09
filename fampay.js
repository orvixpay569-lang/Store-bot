require('dotenv').config();
const axios = require('axios');

// OrvixPay OrvixAPI adapter. The secret remains server-side.
const BASE_URL = String(process.env.ORVIX_API_BASE_URL || 'https://orvixpay-kslj.onrender.com').trim().replace(/\/+$/, '');
const http = axios.create({ timeout: 20000, headers: { Accept: 'application/json' } });

function getKey(settings = {}) {
  return String(process.env.ORVIX_API_KEY || (process.env.IS_CLONE === '1' ? settings.apiKey : '') || '').trim();
}
function explainError(status, message) {
  const m = String(message || '');
  if (status === 401 && /missing/i.test(m)) return 'ORVIX_API_KEY request mein nahi mila. Render Environment mein ORVIX_API_KEY set karo.';
  if (status === 401) return 'OrvixAPI key invalid hai. Dashboard → Developer Portal → Orvix API se key dobara copy karo.';
  if (status === 403) return 'OrvixPay account suspend hai. OrvixPay support se contact karo.';
  if (status === 400 && /wallet is full/i.test(m)) return 'Merchant ka OrvixPay wallet limit full hai. Merchant ko wallet limit resolve karni hogi.';
  if (status === 400) return 'Payment validation fail hui. Amount ₹1–₹5000 ke beech clean number hona chahiye.';
  if (status === 404) return 'OrvixPay order nahi mila. Order ID aur wahi API key check karo.';
  if (status === 429) return 'OrvixPay rate limit aa gayi. Thodi der rukkar dobara status check karo.';
  if (status === 503) return 'OrvixPay payment system maintenance mein hai. Baad mein retry karo.';
  return m || `OrvixPay request failed (HTTP ${status || 'network'}).`;
}

async function generateQr(_upiId, amount, settings = {}) {
  const key = getKey(settings);
  if (!key) return { success: false, error: 'ORVIX_API_KEY missing. Render → Environment mein ORVIX_API_KEY set karo aur service restart karo.' };
  const cleanAmount = Number(String(amount).replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(cleanAmount) || cleanAmount < 1 || cleanAmount > 5000) {
    return { success: false, error: 'Invalid amount: OrvixPay ₹1 se ₹5000 tak accept karta hai.' };
  }
  try {
    const response = await http.post(`${BASE_URL}/api/developer/create-order`, {
      amount: cleanAmount,
      title: String(settings.title || 'ORVIX STORE Purchase').slice(0, 100),
      redirect_url: settings.redirectUrl || undefined
    }, { headers: { 'Content-Type': 'application/json', 'X-OrvixAPI-Key': key } });
    const data = response.data || {};
    if (data.success !== true || !data.data?.order_id || !data.data?.payment_url) {
      return { success: false, error: explainError(response.status, data.message) };
    }
    return {
      success: true, orderId: String(data.data.order_id), famTxnId: String(data.data.order_id),
      paymentUrl: String(data.data.payment_url), amount: cleanAmount,
      payAmount: Number(data.data.amount ?? cleanAmount), environment: String(data.data.mode || '').toLowerCase(),
      mode: String(data.data.mode || '').toLowerCase()
    };
  } catch (err) {
    const status = err.response?.status;
    const message = err.response?.data?.message || err.message;
    console.error('OrvixAPI create-order error:', status || '', err.response?.data || err.message);
    return { success: false, error: status ? explainError(status, message) : 'OrvixPay network error/timeout. Internet aur gateway status check karo. Duplicate order se bachne ke liye turant dobara click mat karo.' };
  }
}

async function checkVerificationStatus(orderId, settings = {}) {
  const key = getKey(settings);
  if (!key || !orderId) return null;
  try {
    const response = await http.get(`${BASE_URL}/api/developer/order-status/${encodeURIComponent(String(orderId))}`, {
      headers: { 'X-OrvixAPI-Key': key }
    });
    const data = response.data || {};
    const raw = String(data.data?.status || '').toLowerCase();
    if (data.success !== true || !['pending', 'success', 'failed'].includes(raw)) return null;
    return {
      status: raw, verified: raw === 'success', amount: data.data.amount == null ? null : Number(data.data.amount),
      txnId: String(data.data.order_id || orderId), environment: null, rawStatus: raw
    };
  } catch (err) {
    console.error('OrvixAPI order-status error:', err.response?.status || '', err.response?.data || err.message);
    return null; // Status API/network errors never fulfill an order.
  }
}
async function submitUtr({ orderId }) { return { success: true, txnId: orderId, status: 'pending', verified: false }; }
async function getPaymentHistory() { return null; }
module.exports = { generateQr, submitUtr, checkVerificationStatus, getPaymentHistory };
