import {
    getNotificationPreferences,
    saveNotificationPreferences,
    NOTIFICATION_TYPES,
    NOTIFICATION_CHANNELS
} from '../models/notifications-model.js'


/* =========================================================
NOTIFICATION PREFERENCES
========================================================= */

/**
 * Get the authenticated user's ID.
 *
 * @param {Object} req
 * @returns {number|null}
 */
function getAuthenticatedUserId(req) {

    const userId = req.session?.user?.user_id

    if (!Number.isInteger(Number(userId)) || Number(userId) <= 0) {
        return null
    }

    return Number(userId)

}


/**
 * Convert an HTML checkbox value into a boolean.
 *
 * An unchecked checkbox is normally absent from req.body.
 *
 * @param {*} value
 * @returns {boolean}
 */
function parseCheckbox(value) {

    if (value === undefined) {
        return false
    }

    if (
        value === 'true' ||
        value === 'on' ||
        value === '1' ||
        value === true
    ) {
        return true
    }

    if (
        value === 'false' ||
        value === '0' ||
        value === false
    ) {
        return false
    }

    throw new Error('Invalid notification preference value.')

}


/**
 * Display notification preferences.
 *
 * GET /marketplace/notifications/preferences
 */
export async function showNotificationPreferences(req, res) {

    const userId = getAuthenticatedUserId(req)

    if (!userId) {

        req.flash('error', 'Please log in to manage notification preferences.')

        return res.redirect('/login')

    }

    try {

        const preferences = await getNotificationPreferences(userId)

        return res.render(
            'marketplace/notification-preferences',
            {
                title: 'Notification Preferences',
                preferences,
                notificationTypes: NOTIFICATION_TYPES,
                notificationChannels: NOTIFICATION_CHANNELS
            }
        )

    } catch (error) {

        console.error(
            'Error displaying notification preferences:',
            error.message
        )

        req.flash(
            'error',
            'Unable to load your notification preferences. Please try again.'
        )

        return res.redirect('/marketplace')

    }

}


/* =========================================================
UPDATE NOTIFICATION PREFERENCES
========================================================= */

/**
 * Save notification preferences.
 *
 * POST /marketplace/notifications/preferences
 *
 * The form uses these checkbox names:
 *
 * new_provider_match_email
 * new_provider_match_sms
 * match_accepted_email
 * match_accepted_sms
 * match_declined_email
 * match_declined_sms
 *
 * Unchecked checkboxes are treated as disabled.
 */
export async function updateNotificationPreferences(req, res) {

    const userId = getAuthenticatedUserId(req)

    if (!userId) {

        req.flash('error', 'Please log in to manage notification preferences.')

        return res.redirect('/login')

    }

    try {

        const preferences = []

        /* -----------------------------------------------
        BUILD ALL SUPPORTED PREFERENCES
        ----------------------------------------------- */

        for (const notificationType of NOTIFICATION_TYPES) {

            for (const channel of NOTIFICATION_CHANNELS) {

                const fieldName = `${notificationType}_${channel}`

                const isEnabled = parseCheckbox(
                    req.body?.[fieldName]
                )

                preferences.push({
                    notificationType,
                    channel,
                    isEnabled
                })

            }

        }


        /* -----------------------------------------------
        SAVE USER PREFERENCES
        ----------------------------------------------- */

        await saveNotificationPreferences(
            userId,
            preferences
        )


        /* -----------------------------------------------
        SUCCESS RESPONSE
        ----------------------------------------------- */

        req.flash(
            'success',
            'Your notification preferences have been updated successfully.'
        )

        return res.redirect('/marketplace/notifications/preferences')

    } catch (error) {

        console.error(
            'Error updating notification preferences:',
            error.message
        )

        req.flash(
            'error',
            'Unable to update your notification preferences. Please try again.'
        )

        return res.redirect('/marketplace/notifications/preferences')

    }

}
