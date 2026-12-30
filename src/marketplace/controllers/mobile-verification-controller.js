import {
    createMobileVerificationOtp,
    revokeMobileVerificationOtp,
    confirmMobileVerification
} from '../models/mobile-verification-model.js'

import {
    sendMobileOtpSms
} from '../../services/sms-service.js'


/* =========================================================
VALIDATION HELPERS
========================================================= */

/**
 * Validate a contact method ID.
 */
function validateContactMethodId(value) {
    const id = Number(value)

    if (
        !Number.isSafeInteger(id) ||
        id <= 0
    ) {
        throw new Error(
            'Invalid contact method.'
        )
    }

    return id
}


/* =========================================================
REQUEST MOBILE VERIFICATION
========================================================= */

/**
 * Generate and send a mobile verification OTP.
 *
 * Only the authenticated owner can request verification.
 */
export async function requestMobileVerification(
    req,
    res,
    next
) {
    const userId = req.session.user.user_id

    let contactMethodId

    let verification

    try {
        contactMethodId = validateContactMethodId(
            req.params.id
        )

        // Generate and store the OTP hash.
        verification =
            await createMobileVerificationOtp(
                userId,
                contactMethodId
            )

        try {
            // Deliver the raw OTP through Termii.
            await sendMobileOtpSms({
                mobile: verification.mobile,
                otp: verification.otp
            })

        } catch (smsError) {

            // Revoke an OTP that could not be delivered.
            try {
                await revokeMobileVerificationOtp(
                    userId,
                    contactMethodId,
                    verification.otpId
                )

            } catch (revokeError) {
                console.error(
                    'Failed to revoke undelivered mobile OTP:',
                    revokeError.message
                )
            }

            console.error(
                'Mobile OTP SMS delivery failed:',
                smsError.message
            )

            req.flash(
                'error',
                'We could not send your verification code. Please try again later.'
            )

            return res.redirect(
                '/marketplace/contact-methods'
            )
        }

        req.flash(
            'success',
            'A mobile verification code has been sent. Please check your phone.'
        )

        return res.redirect(
            '/marketplace/contact-methods'
        )

    } catch (error) {

        const userFacingErrors = [
            'Invalid user account.',
            'Invalid contact method.',
            'Contact method not found.',
            'Mobile verification is only available for mobile numbers.',
            'This mobile number has already been verified.',
            'Please wait one minute before requesting another verification code.'
        ]

        if (
            userFacingErrors.includes(error.message)
        ) {
            req.flash('error', error.message)

            return res.redirect(
                '/marketplace/contact-methods'
            )
        }

        return next(error)
    }
}


/* =========================================================
CONFIRM MOBILE VERIFICATION
========================================================= */

/**
 * Confirm a mobile number using its six-digit OTP.
 *
 * The authenticated session determines ownership.
 */
export async function processMobileVerification(
    req,
    res,
    next
) {
    try {
        const userId = req.session.user.user_id

        const contactMethodId =
            validateContactMethodId(req.params.id)

        const { otp } = req.body

        await confirmMobileVerification(
            userId,
            contactMethodId,
            otp
        )

        req.flash(
            'success',
            'Your mobile number has been successfully verified.'
        )

        return res.redirect(
            '/marketplace/contact-methods'
        )

    } catch (error) {

        const userFacingErrors = [
            'Invalid user account.',
            'Invalid contact method.',
            'Contact method not found.',
            'Please enter a valid six-digit verification code.',
            'Mobile verification is only available for mobile numbers.',
            'This mobile number has already been verified.',
            'This verification code is invalid, expired, or has already been used. Please request a new code.',
            'The verification code you entered is incorrect.',
            'You have exceeded the maximum verification attempts. Please request a new verification code.'
        ]

        if (
            userFacingErrors.includes(error.message)
        ) {
            req.flash('error', error.message)

            return res.redirect(
                '/marketplace/contact-methods'
            )
        }

        return next(error)
    }
}
