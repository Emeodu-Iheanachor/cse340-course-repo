import {
    getAdminServiceRequests,
    matchProvidersToRequest,
    getProviderMatches,
    respondToServiceMatch,
    getCustomerRequestMatches
} from '../models/service-matching-model.js'


/* =========================================================
ADMINISTRATOR CONTROLLERS
========================================================= */

/**
 * Display customer service requests to administrators.
 */
export async function showAdminServiceRequests(req, res) {

    try {

        const requests = await getAdminServiceRequests()

        return res.render(
            'marketplace/admin/service-requests',
            {
                title: 'Customer Service Requests',
                requests
            }
        )

    } catch (error) {

        console.error(
            'Error loading customer service requests:',
            error
        )

        req.flash(
            'error',
            'Unable to load customer service requests.'
        )

        return res.redirect('/dashboard')

    }

}


/**
 * Initiate provider matching for a customer request.
 */
export async function runServiceMatching(req, res) {

    const requestId = Number(req.params.id)

    if (
        !Number.isSafeInteger(requestId) ||
        requestId <= 0
    ) {

        req.flash(
            'error',
            'Invalid service request ID.'
        )

        return res.redirect(
            '/marketplace/admin/requests'
        )

    }

    try {

        const admin = req.session.user

        const result = await matchProvidersToRequest({

            requestId,

            adminId: admin.user_id,

            ip_address: req.ip,

            user_agent: req.get('user-agent') || null

        })

        if (result.newMatches > 0) {

            req.flash(
                'success',
                `${result.newMatches} new provider match(es) created for request #${requestId}. Total matches: ${result.totalMatches}.`
            )

        } else if (result.totalMatches > 0) {

            req.flash(
                'info',
                `No new matches were necessary. Request #${requestId} already has ${result.totalMatches} match(es).`
            )

        } else {

            req.flash(
                'error',
                `No eligible providers were found for request #${requestId}. The request remains open.`
            )

        }

        return res.redirect(
            '/marketplace/admin/requests'
        )

    } catch (error) {

        console.error(
            `Error matching providers for request ${requestId}:`,
            error
        )

        const safeErrors = [
            'Invalid service request ID.',
            'Invalid administrator ID.',
            'Service request not found.',
            'Only open or matched requests can be matched.'
        ]

        const safeMessage = safeErrors.includes(
            error.message
        )
            ? error.message
            : 'Unable to match providers with this request.'

        req.flash('error', safeMessage)

        return res.redirect(
            '/marketplace/admin/requests'
        )

    }

}


/* =========================================================
PROVIDER CONTROLLERS
========================================================= */

/**
 * Display matches assigned to the authenticated provider.
 */
export async function showProviderMatches(req, res) {

    try {

        const userId = req.session.user.user_id

        const matches = await getProviderMatches(userId)

        return res.render(
            'marketplace/provider-matches',
            {
                title: 'My Service Matches',
                matches
            }
        )

    } catch (error) {

        console.error(
            'Error loading provider matches:',
            error
        )

        req.flash(
            'error',
            'Unable to load your service matches.'
        )

        return res.redirect('/dashboard')

    }

}


/**
 * Accept a provider match.
 */
export async function acceptServiceMatch(req, res) {

    return processMatchResponse(
        req,
        res,
        'accepted'
    )

}


/**
 * Decline a provider match.
 */
export async function declineServiceMatch(req, res) {

    return processMatchResponse(
        req,
        res,
        'declined'
    )

}


/**
 * Shared handler for accepting and declining matches.
 */
async function processMatchResponse(
    req,
    res,
    response
) {

    const matchId = Number(req.params.id)

    if (
        !Number.isSafeInteger(matchId) ||
        matchId <= 0
    ) {

        req.flash(
            'error',
            'Invalid service match ID.'
        )

        return res.redirect(
            '/marketplace/my-matches'
        )

    }

    try {

        const userId = req.session.user.user_id

        await respondToServiceMatch({

            userId,

            matchId,

            response,

            ip_address: req.ip,

            user_agent: req.get('user-agent') || null

        })

        req.flash(
            'success',
            response === 'accepted'
                ? 'You have successfully accepted this service match.'
                : 'You have successfully declined this service match.'
        )

        return res.redirect(
            '/marketplace/my-matches'
        )

    } catch (error) {

        console.error(
            `Error processing ${response} match:`,
            error
        )

        const safeErrors = [
            'Invalid provider account.',
            'Invalid match ID.',
            'Invalid service match ID.',
            'Invalid match response.',
            'Service match not found.',
            'This service match has already been responded to.'
]

        req.flash(
            'error',
            safeErrors.includes(error.message)
                ? error.message
                : 'Unable to process your service match response.'
        )

        return res.redirect(
            '/marketplace/my-matches'
        )

    }

}


/* =========================================================
CUSTOMER CONTROLLERS
========================================================= */

/**
 * Display matches belonging to one customer request.
 */
export async function showCustomerRequestMatches(req, res) {

    const requestId = Number(req.params.id)

    if (
        !Number.isSafeInteger(requestId) ||
        requestId <= 0
    ) {

        req.flash(
            'error',
            'Invalid service request ID.'
        )

        return res.redirect(
            '/marketplace/my-requests'
        )

    }

    try {

        const userId = req.session.user.user_id

        const result = await getCustomerRequestMatches(
            userId,
            requestId
        )

        return res.render(
            'marketplace/customer-request-matches',
            {
                title: 'Service Request Matches',
                request: result.request,
                matches: result.matches
            }
        )

    } catch (error) {

        console.error(
            'Error loading customer request matches:',
            error
        )

        const message =
            error.message === 'Service request not found.'
                ? error.message
                : 'Unable to load matches for this service request.'

        req.flash('error', message)

        return res.redirect(
            '/marketplace/my-requests'
        )

    }

}
