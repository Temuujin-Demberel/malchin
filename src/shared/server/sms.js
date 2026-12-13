import { fail } from './validation.js';
import { localAuth } from './email.js';

export const localSMS = env => localAuth(env) && env.LOCAL_SMS_TEST === '1';
export function smsSecret(env) {
    if (localSMS(env)) return 'local-only-sms-code-test-secret-not-for-production';
    if (typeof env.SMS_CODE_SECRET !== 'string' || env.SMS_CODE_SECRET.length < 32) fail(503, 'sms_unavailable');
    return env.SMS_CODE_SECRET;
}
export function smsAvailable(env) {
    return localSMS(env) || !!(env.SMS_CODE_SECRET?.length >= 32 && (env.SMS || env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_MESSAGING_SERVICE_SID));
}
/** Provider adapter; never logs phone numbers, credentials or verification codes. */
export async function sendSMS(env, { to, code, purpose }) {
    if (!smsAvailable(env)) fail(503, 'sms_unavailable');
    const message = { to, text: `MALCHIN ${purpose === 'verify' ? 'verification' : 'password reset'} code: ${code}. Expires in 5 minutes. Do not share this code.` };
    if (localSMS(env)) return { testSMS: { ...message, code } };
    try {
        if (env.SMS) { const receipt = await env.SMS.send(message); if (!receipt?.id) fail(503, 'sms_unavailable'); return {} }
        if (!/^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID) || !/^MG[a-f0-9]{32}$/i.test(env.TWILIO_MESSAGING_SERVICE_SID)) fail(503, 'sms_unavailable');
        const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Authorization: 'Basic ' + btoa(env.TWILIO_ACCOUNT_SID + ':' + env.TWILIO_AUTH_TOKEN), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ To: to, Body: message.text, MessagingServiceSid: env.TWILIO_MESSAGING_SERVICE_SID }) });
        if (!response.ok) fail(503, 'sms_unavailable');
        const receipt = await response.json(); if (!/^SM[a-f0-9]{32}$/i.test(receipt.sid || '') || receipt.error_code || !['accepted', 'queued', 'sending', 'sent', 'delivered'].includes(receipt.status)) fail(503, 'sms_unavailable');
        return {};
    } catch { fail(503, 'sms_unavailable') }
}
