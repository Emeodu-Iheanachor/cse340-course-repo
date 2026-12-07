/**
 * Send an email using the Resend API.
 *
 * This service uses Node.js built-in fetch.
 * No additional npm package is required.
 */
export async function sendEmail({
    to,
    subject,
    html,
    text
}) {
    const apiKey = process.env.RESEND_API_KEY
    const fromEmail = process.env.RESEND_FROM_EMAIL

    if (!apiKey || !fromEmail) {
        throw new Error(
            'Email delivery is not configured. Please configure RESEND_API_KEY and RESEND_FROM_EMAIL.'
        )
    }

    const response = await fetch(
        'https://api.resend.com/emails',
        {
            method: 'POST',

            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                from: fromEmail,
                to: [to],
                subject,
                html,
                text
            })
        }
    )

    const result = await response.json()

    if (!response.ok) {
        console.error(
            'Email delivery failed:',
            response.status,
            result
        )

        throw new Error(
            'The verification email could not be delivered. Please try again later.'
        )
    }

    return result
}


/**
 * Send an email verification message.
 */
export async function sendEmailVerification({
    email,
    verificationUrl
}) {
    const subject = 'Verify Your Service Network Email Address'

    const text = `
Hello,

Please verify your email address for your Service Network account.

Open the link below to complete verification:

${verificationUrl}

This verification link expires in 30 minutes.

If you did not request this verification, you can ignore this message.

Service Network
`

    const html = `
        <div style="
            font-family: Arial, sans-serif;
            max-width: 600px;
            margin: 0 auto;
            line-height: 1.6;
            color: #17324d;
        ">

            <h2>Verify Your Email Address</h2>

            <p>
                Hello,
            </p>

            <p>
                Please verify your email address for your
                Service Network account.
            </p>

            <p style="margin: 30px 0;">

                <a
                    href="${verificationUrl}"
                    style="
                        display: inline-block;
                        padding: 12px 22px;
                        background: #176b68;
                        color: #ffffff;
                        text-decoration: none;
                        border-radius: 5px;
                        font-weight: bold;
                    "
                >
                    Verify Email Address
                </a>

            </p>

            <p>
                This verification link expires in 30 minutes.
            </p>

            <p>
                If you did not request this verification,
                you can ignore this message.
            </p>

            <p>
                Service Network
            </p>

        </div>
    `

    return sendEmail({
        to: email,
        subject,
        html,
        text
    })
}
