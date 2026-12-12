const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
});

const STAGE_COPY = {
  pending:    { title: 'Order received',        body: 'We have your device and will assign a rider shortly.' },
  assigned:   { title: 'Rider assigned',        body: 'A rider is on the way to pick up your device.' },
  on_the_way: { title: 'Rider on the way',      body: 'Your rider is heading to you now.' },
  picked_up:  { title: 'Device picked up',      body: 'Your device is with us and heading to the engineer.' },
  in_repair:  { title: 'Repair started',        body: 'An engineer is working on your device.' },
  repaired:   { title: 'Repair complete',       body: 'Your device is fixed and waiting for a rider.' },
  returning:  { title: 'On the way back',       body: 'Your rider is bringing your device back to you.' },
  completed:  { title: 'Delivered',             body: 'Your device has been delivered. Thank you for choosing us.' },
  cancelled:  { title: 'Order cancelled',       body: 'Your order has been cancelled. Contact us if this was a mistake.' }
};

const sendStageEmail = async ({ to, orderNumber, stage }) => {
  const copy = STAGE_COPY[stage];
  if (!copy || !to) return;

  await transporter.sendMail({
    from: process.env.MAIL_FROM || 'PhoneFix <no-reply@phonefix.app>',
    to,
    subject: `${copy.title} - ${orderNumber}`,
    text: `${copy.title}\n\n${copy.body}\n\nOrder: ${orderNumber}\nStage: ${stage}`,
    html: `<h2>${copy.title}</h2><p>${copy.body}</p><p><strong>Order:</strong> ${orderNumber}<br/><strong>Stage:</strong> ${stage}</p>`
  });
};

module.exports = { sendStageEmail };