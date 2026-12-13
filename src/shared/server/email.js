import { fail } from './validation.js';
export function localAuth(env) {
    if (env.LOCAL_AUTH !== '1' || !env.AUTH_ORIGIN) return false;
    const url = new URL(env.AUTH_ORIGIN); return url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
}
export function emailAvailable(env) { return !!env.MAILER || localAuth(env) && env.LOCAL_EMAIL_TEST === '1' || !!(env.RESEND_API_KEY && env.MAIL_FROM) }
/** External provider adapter. No internal service HTTP or token logging. */
export async function sendEmail(env, { to, purpose, token }) {
    const link = env.AUTH_ORIGIN + '/#/account?' + new URLSearchParams({ action: purpose, token });
    const message = { to, subject: purpose === 'verify' ? 'МАЛЧИН — Имэйл баталгаажуулах' : 'МАЛЧИН — Нууц үг шинэчлэх', text: `${link}\nЭнэ холбоос 30 минут хүчинтэй. Та хүсэлт гаргаагүй бол үл тооно уу.` };
    if (env.MAILER) { await env.MAILER.send(message); return {} }
    if (localAuth(env) && env.LOCAL_EMAIL_TEST === '1') return { testDelivery: message };
    if (!emailAvailable(env)) fail(503, 'email_unavailable');
    try {
        const response = await fetch('https://api.resend.com/emails', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, ...message }) });
        if (!response.ok) fail(503, 'email_unavailable');
        const receipt = await response.json(); if (typeof receipt.id !== 'string' || !receipt.id) fail(503, 'email_unavailable');
        return {};
    } catch { fail(503, 'email_unavailable') }
}
