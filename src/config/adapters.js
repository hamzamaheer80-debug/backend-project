import nodemailer from "nodemailer";

export function adapters(env = process.env) {
  const port = Number(env.SMTP_PORT || 587);
  const smtp = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    ...(env.SMTP_USER 
      ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } 
      : {}),
  });

  return {
    verifyEmail: () => smtp.verify(),
    email: {
      send: (to, code) =>
        smtp.sendMail({
          from: env.MAIL_FROM,
          to,
          subject: "Verify your marketplace account",
          text: `Your code is ${code}. It expires in ten minutes.`,
        }),
    },
  };
}