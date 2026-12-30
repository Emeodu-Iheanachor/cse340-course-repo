import {
    randomBytes,
    timingSafeEqual
} from 'crypto'


/* =========================================================
GENERATE CSRF TOKEN
========================================================= */

/**
 * Generate or retrieve a CSRF token for the current session.
 */
export function setCsrfToken(req, res, next) {

    if (!req.session) {
        return res.status(500).send(
            'Session is unavailable.'
        )
    }

    if (!req.session.csrfToken) {

        req.session.csrfToken =
            randomBytes(32).toString('hex')

    }

    res.locals.csrfToken = req.session.csrfToken

    next()

}


/* =========================================================
VERIFY CSRF TOKEN
========================================================= */

/**
 * Validate the submitted CSRF token against the session token.
 */
export function verifyCsrfToken(req, res, next) {

    const sessionToken = req.session?.csrfToken

    const submittedToken = req.body?._csrf

    if (
        typeof sessionToken !== 'string' ||
        typeof submittedToken !== 'string'
    ) {
        return res.status(403).send(
            'Invalid or missing security token. Please refresh the page and try again.'
        )
    }

    // Both tokens must be 64 hexadecimal characters.
    const tokenPattern = /^[a-f0-9]{64}$/i

    if (
        !tokenPattern.test(sessionToken) ||
        !tokenPattern.test(submittedToken)
    ) {
        return res.status(403).send(
            'Invalid security token. Please refresh the page and try again.'
        )
    }

    const sessionBuffer = Buffer.from(
        sessionToken,
        'hex'
    )

    const submittedBuffer = Buffer.from(
        submittedToken,
        'hex'
    )

    // Compare tokens using a timing-safe comparison.
    if (
        !timingSafeEqual(
            sessionBuffer,
            submittedBuffer
        )
    ) {
        return res.status(403).send(
            'Security verification failed. Please refresh the page and try again.'
        )
    }

    next()

}
