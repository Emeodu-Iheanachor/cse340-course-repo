import db from '../../models/db.js'


/* =========================================================
NOTIFICATION CONSTANTS
========================================================= */

/**
 * Supported notification types.
 */
export const NOTIFICATION_TYPES = [
    'new_provider_match',
    'match_accepted',
    'match_declined'
]

/**
 * Supported notification channels.
 */
export const NOTIFICATION_CHANNELS = [
    'email',
    'sms'
]

/**
 * Supported notification delivery statuses.
 */
export const NOTIFICATION_STATUSES = [
    'pending',
    'processing',
    'sent',
    'delivered',
    'failed'
]


/* =========================================================
VALIDATION HELPERS
========================================================= */

/**
 * Validate a positive integer ID.
 */
function isValidId(value) {
    return Number.isInteger(Number(value)) && Number(value) > 0
}


/**
 * Validate a notification type.
 */
function isValidNotificationType(type) {
    return NOTIFICATION_TYPES.includes(type)
}


/**
 * Validate a notification channel.
 */
function isValidNotificationChannel(channel) {
    return NOTIFICATION_CHANNELS.includes(channel)
}


/**
 * Validate a notification status.
 */
function isValidNotificationStatus(status) {
    return NOTIFICATION_STATUSES.includes(status)
}


/* =========================================================
GET NOTIFICATION PREFERENCES
========================================================= */

/**
 * Retrieve all supported notification preferences for a user.
 *
 * Missing preferences are returned as disabled.
 * This ensures users must explicitly enable notifications.
 *
 * @param {number} userId
 * @returns {Promise<Array>}
 */
export async function getNotificationPreferences(userId) {

    if (!isValidId(userId)) {
        throw new Error('A valid user ID is required.')
    }

    const sql = `
        SELECT
            supported.notification_type,
            supported.channel,
            COALESCE(
                preferences.is_enabled,
                FALSE
            ) AS is_enabled,
            preferences.preference_id

        FROM (
            SELECT
                notification_type,
                channel

            FROM (
                VALUES
                    ('new_provider_match', 'email'),
                    ('new_provider_match', 'sms'),
                    ('match_accepted', 'email'),
                    ('match_accepted', 'sms'),
                    ('match_declined', 'email'),
                    ('match_declined', 'sms')
            ) AS supported_types(
                notification_type,
                channel
            )
        ) AS supported

        LEFT JOIN notification_preferences AS preferences
            ON preferences.notification_type =
                supported.notification_type

            AND preferences.channel =
                supported.channel

            AND preferences.user_id = $1

        ORDER BY
            supported.notification_type,
            supported.channel
    `

    const result = await db.query(sql, [Number(userId)])

    return result.rows
}


/* =========================================================
SAVE NOTIFICATION PREFERENCES
========================================================= */

/**
 * Save notification preferences for a user.
 *
 * Each preference must contain:
 * {
 *     notificationType: 'new_provider_match',
 *     channel: 'email',
 *     isEnabled: true
 * }
 *
 * Unsubmitted preferences are left unchanged.
 *
 * @param {number} userId
 * @param {Array} preferences
 * @returns {Promise<Array>}
 */
export async function saveNotificationPreferences(
    userId,
    preferences
) {

    if (!isValidId(userId)) {
        throw new Error('A valid user ID is required.')
    }

    if (!Array.isArray(preferences) || preferences.length === 0) {
        throw new Error('At least one notification preference is required.')
    }

    const submittedPreferences = new Set()

    for (const preference of preferences) {

        if (!preference || typeof preference !== 'object') {
            throw new Error('Invalid notification preference.')
        }

        const {
            notificationType,
            channel,
            isEnabled
        } = preference

        if (!isValidNotificationType(notificationType)) {
            throw new Error('Invalid notification type.')
        }

        if (!isValidNotificationChannel(channel)) {
            throw new Error('Invalid notification channel.')
        }

        if (typeof isEnabled !== 'boolean') {
            throw new Error(
                'Notification preference must be true or false.'
            )
        }

        const preferenceKey = `${notificationType}:${channel}`

        if (submittedPreferences.has(preferenceKey)) {
            throw new Error('Duplicate notification preference submitted.')
        }

        submittedPreferences.add(preferenceKey)
    }

    const client = await db.connect()

    try {

        await client.query('BEGIN')

        const savedPreferences = []

        for (const preference of preferences) {

            const {
                notificationType,
                channel,
                isEnabled
            } = preference

            const sql = `
                INSERT INTO notification_preferences (
                    user_id,
                    notification_type,
                    channel,
                    is_enabled,
                    created_at,
                    updated_at
                )

                VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)

                ON CONFLICT (
                    user_id,
                    notification_type,
                    channel
                )

                DO UPDATE SET
                    is_enabled = EXCLUDED.is_enabled,
                    updated_at = CURRENT_TIMESTAMP

                RETURNING
                    preference_id,
                    user_id,
                    notification_type,
                    channel,
                    is_enabled,
                    created_at,
                    updated_at
            `

            const result = await client.query(sql, [
                Number(userId),
                notificationType,
                channel,
                isEnabled
            ])

            savedPreferences.push(result.rows[0])
        }

        await client.query('COMMIT')

        return savedPreferences

    } catch (error) {

        await client.query('ROLLBACK')

        throw error

    } finally {

        client.release()

    }
}


/* =========================================================
GET VERIFIED NOTIFICATION CONTACTS
========================================================= */

/**
 * Retrieve verified contact methods belonging to a user.
 *
 * Email notifications use verified email addresses.
 * SMS notifications use verified mobile numbers.
 *
 * Primary contact methods are listed first.
 *
 * @param {number} userId
 * @param {string} channel
 * @returns {Promise<Array>}
 */
export async function getVerifiedNotificationContacts(
    userId,
    channel
) {

    if (!isValidId(userId)) {
        throw new Error('A valid user ID is required.')
    }

    if (!isValidNotificationChannel(channel)) {
        throw new Error('Invalid notification channel.')
    }

    const contactType = channel === 'email'
        ? 'email'
        : 'mobile'

    const sql = `
        SELECT
            contact_method_id,
            user_id,
            contact_type,
            contact_value,
            is_primary,
            is_verified,
            verified_at

        FROM user_contact_methods

        WHERE user_id = $1
            AND contact_type = $2
            AND is_verified = TRUE

        ORDER BY
            is_primary DESC,
            created_at ASC,
            contact_method_id ASC
    `

    const result = await db.query(sql, [
        Number(userId),
        contactType
    ])

    return result.rows
}


/* =========================================================
CREATE NOTIFICATION LOG
========================================================= */

/**
 * Record a notification attempt.
 *
 * New notification logs always begin with pending status.
 * Delivery attempts and results are updated separately.
 *
 * @param {Object} notification
 * @returns {Promise<Object>}
 */
export async function createNotificationLog({
    userId = null,
    requestId = null,
    matchId = null,
    contactMethodId = null,
    channel,
    notificationType,
    message
}) {

    if (
        userId !== null &&
        !isValidId(userId)
    ) {
        throw new Error('Invalid notification user ID.')
    }

    if (
        requestId !== null &&
        !isValidId(requestId)
    ) {
        throw new Error('Invalid service request ID.')
    }

    if (
        matchId !== null &&
        !isValidId(matchId)
    ) {
        throw new Error('Invalid service match ID.')
    }

    if (
        contactMethodId !== null &&
        !isValidId(contactMethodId)
    ) {
        throw new Error('Invalid contact method ID.')
    }

    if (!isValidNotificationChannel(channel)) {
        throw new Error('Invalid notification channel.')
    }

    if (!isValidNotificationType(notificationType)) {
        throw new Error('Invalid notification type.')
    }

    if (
        typeof message !== 'string' ||
        message.trim().length === 0
    ) {
        throw new Error('Notification message is required.')
    }

    const sql = `
        INSERT INTO notification_logs (
            user_id,
            request_id,
            match_id,
            contact_method_id,
            notification_channel,
            notification_type,
            message,
            delivery_status,
            attempt_count,
            created_at
        )

        VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            'pending',
            0,
            CURRENT_TIMESTAMP
        )

        RETURNING
            notification_id,
            user_id,
            request_id,
            match_id,
            contact_method_id,
            notification_channel,
            notification_type,
            message,
            delivery_status,
            attempt_count,
            created_at
    `

    const result = await db.query(sql, [
        userId === null ? null : Number(userId),
        requestId === null ? null : Number(requestId),
        matchId === null ? null : Number(matchId),
        contactMethodId === null ? null : Number(contactMethodId),
        channel,
        notificationType,
        message.trim()
    ])

    return result.rows[0]
}


/* =========================================================
UPDATE NOTIFICATION LOG
========================================================= */

/**
 * Update the result of a notification delivery attempt.
 *
 * Supported updates:
 * - deliveryStatus
 * - providerReference
 * - errorMessage
 * - incrementAttempt
 *
 * sent_at is recorded when the provider accepts a message
 * or when an actual delivery confirmation is received.
 *
 * @param {number} notificationId
 * @param {Object} updates
 * @returns {Promise<Object|null>}
 */
export async function updateNotificationLog(
    notificationId,
    {
        deliveryStatus,
        providerReference = null,
        errorMessage = null,
        incrementAttempt = false
    }
) {

    if (!isValidId(notificationId)) {
        throw new Error('A valid notification ID is required.')
    }

    if (!isValidNotificationStatus(deliveryStatus)) {
        throw new Error('Invalid notification delivery status.')
    }

    if (typeof incrementAttempt !== 'boolean') {
        throw new Error('incrementAttempt must be true or false.')
    }

    if (
        providerReference !== null &&
        typeof providerReference !== 'string'
    ) {
        throw new Error('Invalid notification provider reference.')
    }

    if (
        errorMessage !== null &&
        typeof errorMessage !== 'string'
    ) {
        throw new Error('Invalid notification error message.')
    }

    const sql = `
        UPDATE notification_logs

        SET
            delivery_status = $2,

            provider_reference = COALESCE(
                $3,
                provider_reference
            ),

            error_message = $4,

            attempt_count = attempt_count +
                CASE
                    WHEN $5 = TRUE THEN 1
                    ELSE 0
                END,

            sent_at = CASE
                WHEN $2 IN ('sent', 'delivered')
                    THEN COALESCE(sent_at, CURRENT_TIMESTAMP)
                ELSE sent_at
            END

        WHERE notification_id = $1

        RETURNING
            notification_id,
            user_id,
            request_id,
            match_id,
            contact_method_id,
            notification_channel,
            notification_type,
            delivery_status,
            provider_reference,
            error_message,
            attempt_count,
            sent_at,
            created_at
    `

    const result = await db.query(sql, [
        Number(notificationId),
        deliveryStatus,
        providerReference,
        errorMessage,
        incrementAttempt
    ])

    return result.rows[0] || null
}
