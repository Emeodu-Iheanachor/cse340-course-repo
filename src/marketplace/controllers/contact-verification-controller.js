import {
    createEmailVerificationToken,
    revokeEmailVerificationToken,
    getEmailVerificationDetails,
    confirmEmailVerification
} from '../models/contact-verification-model.js'

import {
    sendEmailVerification
} from '../../services/email-service.js'


/**
 * Request email verification.
 *
 * This action requires an authenticated user.
 */
export async function requestEmailVerification(req, res, next) {
    const userId = req.session.user.user_id

    const contactMethodId = Number(req.params.id)

    if (
        !Number.isSafeInteger(contactMethodId) ||
        contactMethodId <= 0
    ) {
        req.flash('error', 'Invalid contact method.')

        return res.redirect('/marketplace/contact-methods')
    }

    let verificationToken

    try {
        const verification =
            await createEmailVerificationToken(
                userId,
                contactMethodId
            )

        verificationToken = verification.token

        const baseUrl = process.env.APP_BASE_URL

        if (!baseUrl) {
            throw new Error(
                'APP_BASE_URL has not been configured.'
            )
        }

        const verificationUrl =
            `${baseUrl.replace(/\/$/, '')}` +
            `/marketplace/contact-methods/verify?token=` +
            encodeURIComponent(verificationToken)

        await sendEmailVerification({
            email: verification.email,
            verificationUrl
        })

        req.flash(
            'success',
            'A verification link has been sent to your email address. Please check your inbox.'
        )

        return res.redirect('/marketplace/contact-methods')

    } catch (error) {

        // Do not leave an unusable active token behind.
        if (verificationToken) {
            try {
                await revokeEmailVerificationToken(
                    verificationToken
                )
            } catch (revokeError) {
                console.error(
                    'Could not revoke undelivered verification token:',
                    revokeError.message
                )
            }
        }

        if (
            error.message.includes('already been verified') ||
            error.message.includes('Please wait') ||
            error.message.includes('Contact method') ||
            error.message.includes('email addresses')
        ) {
            req.flash('error', error.message)

            return res.redirect('/marketplace/contact-methods')
        }

        next(error)
    }
}


/**
 * Display the email verification confirmation page.
 *
 * This GET request does not consume the token.
 */
export async function showEmailVerification(req, res, next) {
    const token = req.query.token

    try {
        const verification =
            await getEmailVerificationDetails(token)

        return res.render(
            'marketplace/verify-email',
            {
                verification,
                token
            }
        )

    } catch (error) {
        next(error)
    }
}


/**
 * Confirm email verification.
 *
 * This POST request consumes the token.
 * It does not require login because possession of
 * the emailed token proves access to the email address.
 */
export async function processEmailVerification(req, res, next) {
    const token = req.body.token

    try {
        await confirmEmailVerification(token)

        return res.render(
            'marketplace/verify-email-success'
        )

    } catch (error) {

        if (
            error.message.includes('verification link') ||
            error.message.includes('email address cannot be verified')
        ) {
            return res.render(
                'marketplace/verify-email',
                {
                    verification: null,
                    token: null,
                    errorMessage: error.message
                }
            )
        }

        next(error)
    }
}
