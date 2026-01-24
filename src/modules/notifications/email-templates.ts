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

const baseEmailTemplate = (content: string) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333333;
      margin: 0;
      padding: 0;
      background-color: #f5f5f5;
    }
    .email-container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
    }
    .header {
      background-color: #15205A;
      padding: 30px;
      text-align: center;
    }
    .header h1 {
      color: #ffffff;
      margin: 0;
      font-size: 24px;
    }
    .content {
      padding: 40px 30px;
    }
    .content h2 {
      color: #15205A;
      margin-top: 0;
    }
    .content p {
      color: #666666;
      margin: 15px 0;
    }
    .alert-box {
      background-color: #fff3cd;
      border-left: 4px solid #ffc107;
      padding: 15px;
      margin: 20px 0;
    }
    .alert-box p {
      margin: 5px 0;
      color: #856404;
    }
    .button {
      display: inline-block;
      padding: 14px 32px;
      background-color: #15205A;
      color: #ffffff !important;
      text-decoration: none;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 500;
      margin: 20px 0;
      text-align: center;
    }
    .button:hover {
      background-color: #0f1640;
    }
    .button-container {
      text-align: center;
      margin: 30px 0;
    }
    .footer {
      background-color: #f8f9fa;
      padding: 20px 30px;
      text-align: center;
      color: #666666;
      font-size: 14px;
    }
    .info-box {
      background-color: #f8f9fa;
      border: 1px solid #dee2e6;
      border-radius: 4px;
      padding: 15px;
      margin: 20px 0;
    }
    .info-box p {
      margin: 5px 0;
      color: #495057;
    }
  </style>
</head>
<body>
  <div class="email-container">
    <div class="header">
      <h1>SellAbroad</h1>
    </div>
    <div class="content">
      ${content}
    </div>
    <div class="footer">
      <p>This is an automated message from SellAbroad. Please do not reply to this email.</p>
      <p>&copy; ${new Date().getFullYear()} SellAbroad. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
`;

export const paymentFailedTemplate = (data: PaymentFailedData): string => {
  const content = `
    <h2>Payment Failed - Action Required</h2>
    <p>Dear ${data.merchantName},</p>
    <p>We were unable to process your subscription payment. Your subscription is now past due.</p>
    
    <div class="alert-box">
      <p><strong>Payment Details:</strong></p>
      <p>Invoice ID: ${data.invoiceId}</p>
      <p>Amount: ${data.amount} ${data.currency.toUpperCase()}</p>
      <p>Attempt: ${data.attemptCount}</p>
      ${data.failureReason ? `<p>Reason: ${data.failureReason}</p>` : ''}
    </div>
    
    <p><strong>What you need to do:</strong></p>
    <ol>
      <li>Update your payment method in your account settings</li>
      <li>Ensure your payment method has sufficient funds</li>
      <li>Verify your card hasn't expired</li>
    </ol>
    
    ${data.updatePaymentUrl ? `
    <div class="button-container">
      <a href="${data.updatePaymentUrl}" class="button">Update Payment Method</a>
    </div>
    ` : ''}
    
    <div class="info-box">
      <p><strong>Important:</strong> If payment is not updated within the next billing cycle, your subscription may be canceled.</p>
    </div>
    
    <p>If you have any questions or need assistance, please contact our support team.</p>
    <p>Best regards,<br>The SellAbroad Team</p>
  `;

  return baseEmailTemplate(content);
};

export const paymentSucceededTemplate = (data: {
  merchantName: string;
  invoiceId: string;
  amount: string;
  currency: string;
}): string => {
  const content = `
    <h2>Payment Successful</h2>
    <p>Dear ${data.merchantName},</p>
    <p>Your subscription payment has been processed successfully.</p>
    
    <div class="info-box">
      <p><strong>Payment Details:</strong></p>
      <p>Invoice ID: ${data.invoiceId}</p>
      <p>Amount: ${data.amount} ${data.currency.toUpperCase()}</p>
      <p>Date: ${new Date().toLocaleDateString()}</p>
    </div>
    
    <p>Your subscription remains active. Thank you for your continued business.</p>
    <p>Best regards,<br>The SellAbroad Team</p>
  `;

  return baseEmailTemplate(content);
};

export default {
  paymentFailedTemplate,
  paymentSucceededTemplate,
};
