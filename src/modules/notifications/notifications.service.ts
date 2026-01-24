import emailService from './email.service';
import emailTemplates from './email-templates';
import logger from '@shared/utils/logger';
import env from '@config/env';

interface PaymentFailedData {
  merchantName: string;
  merchantEmail: string;
  invoiceId: string;
  amount: string;
  currency: string;
  attemptCount: number;
  failureReason?: string;
  updatePaymentUrl?: string;
}

interface PaymentSucceededData {
  merchantName: string;
  merchantEmail: string;
  invoiceId: string;
  amount: string;
  currency: string;
}

class NotificationsService {
  async sendPaymentFailedNotification(data: PaymentFailedData): Promise<boolean> {
    try {
      const html = emailTemplates.paymentFailedTemplate({
        ...data,
        updatePaymentUrl: data.updatePaymentUrl || `${env.frontend_url || 'https://app.sellabroad.com'}/settings/billing`,
      });

      const subject = `Payment Failed - Action Required (Invoice: ${data.invoiceId})`;

      const sent = await emailService.sendEmail(
        data.merchantEmail,
        subject,
        html
      );

      if (sent) {
        logger.info('[NOTIFICATION] payment_failed_email_sent', {
          merchantEmail: data.merchantEmail,
          invoiceId: data.invoiceId,
          attemptCount: data.attemptCount,
        });
      }

      return sent;
    } catch (error: any) {
      logger.error('[NOTIFICATION] payment_failed_email_error', {
        error: error.message,
        merchantEmail: data.merchantEmail,
        invoiceId: data.invoiceId,
      });
      return false;
    }
  }

  async sendPaymentSucceededNotification(data: PaymentSucceededData): Promise<boolean> {
    try {
      const html = emailTemplates.paymentSucceededTemplate({
        merchantName: data.merchantName,
        invoiceId: data.invoiceId,
        amount: data.amount,
        currency: data.currency,
      });

      const subject = `Payment Successful (Invoice: ${data.invoiceId})`;

      const sent = await emailService.sendEmail(
        data.merchantEmail,
        subject,
        html
      );

      if (sent) {
        logger.info('[NOTIFICATION] payment_succeeded_email_sent', {
          merchantEmail: data.merchantEmail,
          invoiceId: data.invoiceId,
        });
      }

      return sent;
    } catch (error: any) {
      logger.error('[NOTIFICATION] payment_succeeded_email_error', {
        error: error.message,
        merchantEmail: data.merchantEmail,
        invoiceId: data.invoiceId,
      });
      return false;
    }
  }
}

export default new NotificationsService();
