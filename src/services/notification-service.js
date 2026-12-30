import {
    getNotificationPreferences,
    getVerifiedNotificationContacts,
    createNotificationLog,
    updateNotificationLog
} from '../marketplace/models/notifications-model.js'

import {
    sendEmail
} from './email-service.js'

import {
    sendSms
} from './sms-service.js'


/* =========================================================
NOTIFICATION SERVICE
========================================================= */

/**
 * Escape HTML characters before inserting text into email HTML.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {

    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;')

}


/**
 * Convert a plain-text notification message into basic HTML.
 *
 * @param {string} message
 * @returns {string}
 */
function createEmailHtml(message) {

    const safeMessage = escapeHtml(message)

    const formattedMessage = safeMessage.replace(/\n/g, '<br>')

    return `
        <!DOCTYPE html>
        <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Service Network Notification</title>
            </head>

            <body style="
                margin: 0;
                padding: 24px;
                font-family: Arial, sans-serif;
                color: #333333;
                line-height: 1.6;
            ">

                <div style="
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 24px;
                    border: 1px solid #dddddd;
                    border-radius: 8px;
                ">

                    <h2 style="color: #176b68;">
                        Service Network
                    </h2>

                    <p>${formattedMessage}</p>

                    <hr style="
                        margin-top: 30px;
                        border: none;
                        border-top: 1px solid #dddddd;
                    ">

                    <p style="
                        font-size: 12px;
                        color: #777777;
                    ">
                        This is an automated notification from Service Network.
                    </p>

                </div>

            </body>
        </html>
    `

}


/**
 * Extract a provider reference from a delivery response.
 *
 * @param {Object} result
 * @returns {string|null}
 */
function getProviderReference(result) {

    const reference =
        result?.messageId ||
        result?.id ||
        result?.data?.id ||
        result?.data?.message_id ||
        null

    return reference ? String(reference) : null

}


/* =========================================================
SEND EMAIL NOTIFICATION
========================================================= */

/**
 * Send an email notification.
 *
 * @param {Object} options
 * @returns {Promise<Object>}
 */
async function deliverEmail({
    contact,
    subject,
    message
}) {

    const result = await sendEmail({
        to: contact.contact_value,
        subject,
        html: createEmailHtml(message),
        text: message
    })

    return {
        providerReference: getProviderReference(result)
    }

}


/* =========================================================
SEND SMS NOTIFICATION
========================================================= */

/**
 * Send an SMS notification.
 *
 * @param {Object} options
 * @returns {Promise<Object>}
 */
async function deliverSms({
    contact,
    message
}) {

    const result = await sendSms({
        mobile: contact.contact_value,
        message
    })

    return {
        providerReference: getProviderReference(result)
    }

}


/* =========================================================
DELIVERY DISPATCHER
========================================================= */

/**
 * Select the appropriate delivery method.
 *
 * @param {Object} options
 * @returns {Promise<Object>}
 */
async function deliverNotification({
    channel,
    contact,
    subject,
    message
}) {

    if (channel === 'email') {

        return deliverEmail({
            contact,
            subject,
            message
        })

    }

    if (channel === 'sms') {

        return deliverSms({
            contact,
            message
        })

    }

    throw new Error('Unsupported notification channel.')

}


/* =========================================================
PROCESS ONE NOTIFICATION CHANNEL
========================================================= */

/**
 * Process a notification through one enabled channel.
 *
 * The primary verified contact is preferred.
 * If there is no primary contact, the first verified contact
 * returned by the model is used.
 *
 * @param {Object} options
 * @returns {Promise<Object>}
 */
async function processNotificationChannel({
    userId,
    requestId,
    matchId,
    notificationType,
    channel,
    subject,
    message
}) {

    let notificationLog = null

    try {

        /* -----------------------------------------------
        GET VERIFIED CONTACTS
        ----------------------------------------------- */

        const contacts = await getVerifiedNotificationContacts(
            userId,
            channel
        )


        /* -----------------------------------------------
        CREATE NOTIFICATION LOG
        ----------------------------------------------- */

        if (!contacts.length) {

            notificationLog = await createNotificationLog({
                userId,
                requestId,
                matchId,
                contactMethodId: null,
                channel,
                notificationType,
                message
            })

            await updateNotificationLog(
                notificationLog.notification_id,
                {
                    deliveryStatus: 'failed',
                    errorMessage:
                        `No verified ${channel} contact method is available.`,
                    incrementAttempt: false
                }
            )

            return {
                channel,
                status: 'failed',
                reason: 'No verified contact method is available.'
            }

        }


        /* -----------------------------------------------
        SELECT PREFERRED CONTACT
        ----------------------------------------------- */

        const contact = contacts[0]


        /* -----------------------------------------------
        CREATE PENDING LOG
        ----------------------------------------------- */

        notificationLog = await createNotificationLog({
            userId,
            requestId,
            matchId,
            contactMethodId: contact.contact_method_id,
            channel,
            notificationType,
            message
        })


        /* -----------------------------------------------
        SEND NOTIFICATION
        ----------------------------------------------- */

        try {

            const deliveryResult = await deliverNotification({
                channel,
                contact,
                subject,
                message
            })


            /* -------------------------------------------
            RECORD SUCCESSFUL PROVIDER ACCEPTANCE
            ------------------------------------------- */

            await updateNotificationLog(
                notificationLog.notification_id,
                {
                    deliveryStatus: 'sent',
                    providerReference:
                        deliveryResult.providerReference,
                    errorMessage: null,
                    incrementAttempt: true
                }
            )

            return {
                channel,
                status: 'sent',
                notificationId: notificationLog.notification_id
            }

        } catch (deliveryError) {

            /* -------------------------------------------
            RECORD DELIVERY FAILURE
            ------------------------------------------- */

            try {

                await updateNotificationLog(
                    notificationLog.notification_id,
                    {
                        deliveryStatus: 'failed',
                        errorMessage: deliveryError.message,
                        incrementAttempt: true
                    }
                )

            } catch (loggingError) {

                console.error(
                    'Unable to update failed notification log:',
                    loggingError.message
                )

            }

            console.error(
                `${channel.toUpperCase()} notification failed:`,
                deliveryError.message
            )

            return {
                channel,
                status: 'failed',
                notificationId: notificationLog.notification_id,
                reason: deliveryError.message
            }

        }

    } catch (error) {

        console.error(
            `Notification processing error (${channel}):`,
            error.message
        )

        /*
         * If a log was created before an unexpected error,
         * attempt to record the failure.
         */
        if (notificationLog?.notification_id) {

            try {

                await updateNotificationLog(
                    notificationLog.notification_id,
                    {
                        deliveryStatus: 'failed',
                        errorMessage: error.message,
                        incrementAttempt: false
                    }
                )

            } catch (loggingError) {

                console.error(
                    'Unable to record notification processing failure:',
                    loggingError.message
                )

            }

        }

        return {
            channel,
            status: 'failed',
            reason: error.message
        }

    }

}


/* =========================================================
PUBLIC NOTIFICATION FUNCTION
========================================================= */

/**
 * Send a notification to a user using their enabled
 * and verified notification channels.
 *
 * Supported notification types:
 *
 * - new_provider_match
 * - match_accepted
 * - match_declined
 *
 * Supported channels:
 *
 * - email
 * - sms
 *
 * Example:
 *
 * await notifyUser({
 *     userId: 10,
 *     requestId: 5,
 *     matchId: 12,
 *     notificationType: 'new_provider_match',
 *     subject: 'New Service Match',
 *     message: 'You have received a new service match.'
 * })
 *
 * Notification failures are caught and returned.
 * They do not interrupt the calling marketplace operation.
 *
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function notifyUser({
    userId,
    requestId = null,
    matchId = null,
    notificationType,
    subject,
    message
}) {

    /* -----------------------------------------------
    BASIC VALIDATION
    ----------------------------------------------- */

    if (!Number.isInteger(Number(userId)) || Number(userId) <= 0) {

        return {
            success: false,
            reason: 'A valid notification recipient is required.',
            results: []
        }

    }

    if (
        ![
            'new_provider_match',
            'match_accepted',
            'match_declined'
        ].includes(notificationType)
    ) {

        return {
            success: false,
            reason: 'Unsupported notification type.',
            results: []
        }

    }

    if (
        typeof message !== 'string' ||
        !message.trim()
    ) {

        return {
            success: false,
            reason: 'A notification message is required.',
            results: []
        }

    }

    if (
        typeof subject !== 'string' ||
        !subject.trim()
    ) {

        return {
            success: false,
            reason: 'A notification subject is required.',
            results: []
        }

    }


    /* -----------------------------------------------
    GET USER PREFERENCES
    ----------------------------------------------- */

    let preferences

    try {

        preferences = await getNotificationPreferences(
            Number(userId)
        )

    } catch (error) {

        console.error(
            'Unable to retrieve notification preferences:',
            error.message
        )

        return {
            success: false,
            reason: 'Unable to retrieve notification preferences.',
            results: []
        }

    }


    /* -----------------------------------------------
    IDENTIFY ENABLED CHANNELS
    ----------------------------------------------- */

    const enabledChannels = preferences.filter(
        preference =>
            preference.notification_type === notificationType &&
            preference.is_enabled === true
    )


    /*
     * No notification is sent when the user has not
     * explicitly enabled the relevant preferences.
     */

    if (!enabledChannels.length) {

        return {
            success: true,
            skipped: true,
            reason: 'No notification channels are enabled.',
            results: []
        }

    }


    /* -----------------------------------------------
    PROCESS ENABLED CHANNELS
    ----------------------------------------------- */

    const results = []

    for (const preference of enabledChannels) {

        const result = await processNotificationChannel({
            userId: Number(userId),
            requestId,
            matchId,
            notificationType,
            channel: preference.channel,
            subject: subject.trim(),
            message: message.trim()
        })

        results.push(result)

    }


    /* -----------------------------------------------
    RETURN NOTIFICATION SUMMARY
    ----------------------------------------------- */

    const successful = results.filter(
        result => result.status === 'sent'
    ).length

    const failed = results.filter(
        result => result.status === 'failed'
    ).length

    return {
        success: failed === 0,
        userId: Number(userId),
        notificationType,
        totalChannels: results.length,
        successful,
        failed,
        results
    }

}
