const nodemailer = require('nodemailer');


const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    type: 'OAuth2',
    user: process.env.EMAIL_USER,
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    refreshToken: process.env.REFRESH_TOKEN,
  },
});

let verificationPromise;

async function verifyEmailTransporter() {
  if (!process.env.EMAIL_USER || !process.env.CLIENT_ID ||
      !process.env.CLIENT_SECRET || !process.env.REFRESH_TOKEN) {
    throw new Error("Email OAuth environment variables are required")
  }

  if (!verificationPromise) {
    verificationPromise = transporter.verify()
      .then(() => {
        console.log('Email server is ready to send messages');
        return true;
      })
      .catch((error) => {
        verificationPromise = undefined;
        throw error;
      });
  }

  return verificationPromise;
}

// Function to send email
const sendEmail = async (to, subject, text, html) => {
  await verifyEmailTransporter();

  const info = await transporter.sendMail({
    from: `"BACKEND" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
  });

  console.log('Message sent: %s', info.messageId);
  return info;
};


async function sendRegisterationEmail(userEmail, name) {
    const subject = "welcome to BACKEND!";
    const text = `hello ${name}, \n\nThank you for registering BACKEND.
    we're excited to have you on board!\n\nBest regards, \nthe BACKEND team`;
    const html = `<p>hello ${ name },</p><p>thankyou for registering at BACKEND. we're excited to have you on board!</p><p>Best regards,<br> the BACKEND team </p>`;

    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionEmail(userEmail, name, amount, toAccount) {
  const subject = "transaction Successfully!";
    const text = `hello ${name}, \n\nyour Transaction of $${amount} to account ${ toAccount } was successfull.\n\nbest regards, \n the BACKEND team;`
    const html = `<p>hello ${ name },</p><p>your transaction of $${ amount } to account ${ toAccount } was successful.</p><p>Best regards,<br> the BACKEND team </p>`;

    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionfaliureEmail(userEmail, name, amount, toAccount) {
    const subject = "Transaction Failed!";
    const text = `Hello ${name},\n\nYour transaction of $${amount} to account ${toAccount} failed. Please check your account details or try again later.\n\nBest regards,\nThe BACKEND team`;
    const html = `<p>Hello ${name},</p><p>Your transaction of $${amount} to account ${toAccount} failed. Please check your account details or try again later.</p><p>Best regards,<br>The BACKEND team</p>`;

    await sendEmail(userEmail, subject, text, html);
}


module.exports = {
    verifyEmailTransporter,
    sendRegisterationEmail,
    sendTransactionEmail,
    sendTransactionfaliureEmail
};