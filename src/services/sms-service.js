/**
 * Send SMS messages using Termii.
 *
 * This service supports:
 * 1. Mobile verification OTP messages.
 * 2. General Service Network marketplace notifications.
 *
 * The OTP model remains responsible for generating
 * and verifying verification codes.
 *
 * No additional npm package is required.
 */

const TERMII_SMS_ENDPOINT =
    'https://api.ng.termii.com/api/sms/send'


/* =========================================================
PHONE NUMBER VALIDATION
========================================================= */

/**
 * Convert a phone number into the international format
 * required by Termii.
 *
 * Nigerian examples:
 * 08012345678    -> 2348012345678
 * +2348012345678 -> 2348012345678
 * 2348012345678  -> 2348012345678
 *
 * Other international numbers must include their
 * country calling code.
 */
function normalizeMobileNumber(mobile) {
    if (
        typeof mobile !== 'string' ||
        !mobile.trim()
    ) {
        throw new Error(
            'A valid mobile number is required.'
        )
    }

    let number = mobile
        .trim()
        .replace(/[\s().-]/g, '')

    // Convert Nigerian local format.
    if (/^0\d{10}$/.test(number)) {
        number = `234${number.slice(1)}`
    }

    // Remove the international plus sign.
    number = number.replace(/^\+/, '')

    // Validate international number length.
    if (!/^\d{8,15}$/.test(number)) {
        throw new Error(
            'The mobile number must include a valid international country code.'
        )
    }

    return number
}


/* =========================================================
TERMII CONFIGURATION
========================================================= */

/**
 * Retrieve and validate Termii configuration.
 */
function getTermiiConfiguration() {
    const apiKey = process.env.TERMII_API_KEY
    const senderId = process.env.TERMII_SENDER_ID

    const channel =
        process.env.TERMII_CHANNEL || 'dnd'

    if (!apiKey) {
        throw new Error(
            'TERMII_API_KEY has not been configured.'
        )
    }

    if (!senderId) {
        throw new Error(
            'TERMII_SENDER_ID has not been configured.'
        )
    }

    if (!['dnd', 'generic'].includes(channel)) {
        throw new Error(
            'TERMII_CHANNEL must be either dnd or generic.'
        )
    }

    return {
        apiKey,
        senderId,
        channel
    }
}


/* =========================================================
SHARED TERMII MESSAGE DELIVERY
========================================================= */

/**
 * Deliver an SMS message through Termii.
 *
 * This private helper is shared by OTP and general
 * marketplace notification messages.
 *
 * @param {Object} options
 * @param {string} options.mobile Recipient mobile number.
 * @param {string} options.message SMS message content.
 *
 * @returns {Object} SMS delivery information.
 */
async function sendTermiiMessage({
    mobile,
    message
}) {
    if (
        typeof message !== 'string' ||
        !message.trim()
    ) {
        throw new Error(
            'A valid SMS message is required.'
        )
    }

    const {
        apiKey,
        senderId,
        channel
    } = getTermiiConfiguration()

    const recipient = normalizeMobileNumber(mobile)

    const payload = {
        to: recipient,
        from: senderId,
        sms: message.trim(),
        type: 'plain',
        channel,
        api_key: apiKey
    }

    let response

    try {
        response = await fetch(
            TERMII_SMS_ENDPOINT,
            {
                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify(payload),

                signal: AbortSignal.timeout(15000)
            }
        )

    } catch (error) {
        throw new Error(
            `Termii SMS connection failed: ${error.message}`
        )
    }

    let responseData

    try {
        responseData = await response.json()

    } catch {
        responseData = null
    }

    if (
        !response.ok ||
        !responseData?.message_id
    ) {
        const providerMessage =
            responseData?.message ||
            responseData?.error ||
            'The SMS provider did not confirm message acceptance.'

        throw new Error(
            `Termii SMS delivery failed (HTTP ${response.status}): ${providerMessage}`
        )
    }

    return {
        provider: 'termii',
        messageId: responseData.message_id,
        status: 'accepted'
    }
}


/* =========================================================
SEND MOBILE VERIFICATION SMS
========================================================= */

/**
 * Deliver a six-digit mobile verification OTP.
 *
 * @param {Object} options
 * @param {string} options.mobile Recipient mobile number.
 * @param {string} options.otp Six-digit verification code.
 *
 * @returns {Object} SMS delivery information.
 */
export async function sendMobileOtpSms({
    mobile,
    otp
}) {
    if (
        typeof otp !== 'string' ||
        !/^\d{6}$/.test(otp)
    ) {
        throw new Error(
            'A valid six-digit verification code is required.'
        )
    }

    const message =
        `Your Service Network verification code is ${otp}. ` +
        'It expires in 5 minutes. Do not share this code.'

    return sendTermiiMessage({
        mobile,
        message
    })
}


/* =========================================================
SEND GENERAL SMS NOTIFICATIONS
========================================================= */

/**
 * Send a general-purpose SMS notification.
 *
 * This function supports marketplace alerts and other
 * Service Network notifications.
 *
 * @param {Object} options
 * @param {string} options.mobile Recipient mobile number.
 * @param {string} options.message SMS message content.
 *
 * @returns {Object} SMS delivery information.
 */
export async function sendSms({
    mobile,
    message
}) {
    return sendTermiiMessage({
        mobile,
        message
    })
}



