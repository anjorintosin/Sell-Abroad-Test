import emailService from './email.service';
import emailTemplates from './email-templates';
import logger from '@shared/utils/logger';
import env from '@config/env';
import { LOG, DEFAULT_BILLING_BASE_URL, BILLING_PATH } from '@shared/constants';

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
        updatePaymentUrl: data.updatePaymentUrl || `${env.frontend_url || DEFAULT_BILLING_BASE_URL}${BILLING_PATH}`,
      });

      const subject = `Payment Failed - Action Required (Invoice: ${data.invoiceId})`;

      const sent = await emailService.sendEmail(
        data.merchantEmail,
        subject,
        html
      );

      if (sent) {
        logger.info(LOG.NOTIFICATION.PAYMENT_FAILED_EMAIL_SENT, {
          merchantEmail: data.merchantEmail,
          invoiceId: data.invoiceId,
          attemptCount: data.attemptCount,
        });
      }

      return sent;
    } catch (error: any) {
      logger.error(LOG.NOTIFICATION.PAYMENT_FAILED_EMAIL_ERROR, {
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
        logger.info(LOG.NOTIFICATION.PAYMENT_SUCCEEDED_EMAIL_SENT, {
          merchantEmail: data.merchantEmail,
          invoiceId: data.invoiceId,
        });
      }

      return sent;
    } catch (error: any) {
      logger.error(LOG.NOTIFICATION.PAYMENT_SUCCEEDED_EMAIL_ERROR, {
        error: error.message,
        merchantEmail: data.merchantEmail,
        invoiceId: data.invoiceId,
      });
      return false;
    }
  }
}

export default new NotificationsService();
