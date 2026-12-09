# ORVIX PAY (OrvixAPI) setup for Xstore

This project now uses the OrvixAPI. The default base URL is `https://orvixpay-kslj.onrender.com`; it can be overridden through `ORVIX_API_BASE_URL`.

## Required Render environment variables

Set this on the Node.js service:

- `ORVIX_API_KEY` = the 35-character secret beginning with `OP` from **OrvixPay Dashboard → Developer Portal → Orvix API**.
- `ORVIX_API_BASE_URL` = `https://orvixpay-kslj.onrender.com` (the gateway API base URL; no trailing slash).

`ORVIX_API_BASE_URL` defaults to the URL above if omitted. Set it explicitly in Render if you want the base URL managed from Environment Variables. The adapter and Admin Panel status display both read this variable.

Do not put this key in `miniapp.html`, browser JavaScript, GitHub, or the JSON database. Restart/redeploy the service after setting it. Cloned instances may continue to use their isolated `paymentSettings.apiKey` where `IS_CLONE=1`.

## Flow

- Store creates its own order using the actual server-side product/cart price.
- `fampay.js` sends a JSON `POST /api/developer/create-order` with `X-OrvixAPI-Key` and a numeric amount.
- The returned `order_id` is saved on the existing order as `famOrderId`; `mode` is saved as `gatewayEnvironment`.
- Payment completion is NOT inferred from the hosted page, redirect, or button callback. `fampay.js` performs server-side `GET /api/developer/order-status/:orderId` with the same API key.
- Fulfillment continues only after `status === success`, and the returned amount must match the store order. Test-mode orders are not delivered as real purchases.
- Status lookup failures leave the order pending. The user can retry the status check later.

## Supported purchases

Telegram Bot and Mini App paid product purchases, wallet top-ups, Pro Plan, feature application fee, and staff application fee all use the shared `fampay.js` adapter.

## Error handling

The adapter returns actionable messages for missing/invalid keys, suspended accounts, invalid amount, wallet limit, missing order, rate limiting, maintenance, and network/timeouts. An ambiguous create-order timeout is not automatically retried to avoid duplicate orders.

## Button customization

Admin Panel → Menu Buttons:

- Rename built-in Telegram menu labels (emoji can be included).
- Show/hide built-in Telegram main-menu buttons.
- Add/remove custom Telegram link buttons.
- Set the Mini App primary button color with a HEX value (example `#5B3DF5`).
- Change Mini App payment button text and Telegram payment-link button labels.

Telegram controls the native inline-button background colors; Telegram bot buttons can have their text/emoji changed but not arbitrary background colors. Mini App buttons use the admin-selected accent color.
