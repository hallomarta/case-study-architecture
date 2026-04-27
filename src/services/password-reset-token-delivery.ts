import { injectable } from 'inversify';

export interface PasswordResetTokenDelivery {
    sendResetToken(email: string, token: string): Promise<void>;
}

@injectable()
export class LogPasswordResetTokenDelivery
    implements PasswordResetTokenDelivery
{
    async sendResetToken(email: string, token: string): Promise<void> {
        // DEVELOPMENT-ONLY IMPLEMENTATION:
        // In a real application, this would send an email.
        // For this case study, we log it to the console to make it "minimally functional"
        // and allow verification without a real mail server.

        if (process.env.NODE_ENV === 'production') {
            console.warn(
                `[PASSWORD_RESET_DELIVERY] Production mode detected. Token for ${email} will not be logged in plaintext.`
            );
            return;
        }

        console.log(`[PASSWORD_RESET_DELIVERY] To: ${email}, Token: ${token}`);
    }
}
