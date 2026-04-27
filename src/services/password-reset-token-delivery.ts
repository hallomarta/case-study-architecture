import { injectable } from 'inversify';

export interface PasswordResetTokenDelivery {
    sendResetToken(email: string, token: string): Promise<void>;
}

@injectable()
export class LogPasswordResetTokenDelivery
    implements PasswordResetTokenDelivery
{
    async sendResetToken(email: string, token: string): Promise<void> {
        // In a real application, this would send an email.
        // For this case study, we log it to the console to make it "minimally functional"
        // and allow verification without a real mail server.
        console.log(`[PASSWORD_RESET_DELIVERY] To: ${email}, Token: ${token}`);
    }
}
