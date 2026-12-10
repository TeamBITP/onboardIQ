import nodemailer from "nodemailer";

type RequestEmail = {
  title: string;
  description: string;
  category: string;
  location: string;
  createdAt: Date;
};

type EmailResult =
  | { sent: true }
  | { sent: false; error: string };

type ManagerEmailContent = {
  subject: string;
  body: string;
};

export async function sendManagerEmail(content: ManagerEmailContent): Promise<EmailResult> {
  const sender = process.env.GMAIL_USER?.trim();
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  const managerEmail = process.env.ONBOARDIQ_MANAGER_EMAIL?.trim();
  const userEmail = process.env.ONBOARDIQ_USER_EMAIL?.trim();

  if (!sender || !appPassword || !managerEmail || !userEmail) {
    return {
      sent: false,
      error: "Gmail notification is not configured. Set GMAIL_USER, GMAIL_APP_PASSWORD, ONBOARDIQ_USER_EMAIL, and ONBOARDIQ_MANAGER_EMAIL in .env.",
    };
  }

  let transporter: ReturnType<typeof nodemailer.createTransport> | undefined;
  try {
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: sender, pass: appPassword },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transporter.sendMail({
      from: `"OnboardIQ" <${sender}>`,
      to: managerEmail,
      replyTo: userEmail,
      subject: content.subject.replace(/[\r\n]+/g, " ").slice(0, 120),
      text: content.body,
    });
    return { sent: true };
  } catch (error) {
    console.error("Manager request email failed:", error instanceof Error ? error.message : "Unknown mail error.");
    return {
      sent: false,
      error: "The request was saved locally, but Gmail could not send the manager notification. Check the Gmail App Password and server connection.",
    };
  } finally {
    transporter?.close();
  }
}

export async function sendManagerRequestEmail(task: RequestEmail): Promise<EmailResult> {
  return sendManagerEmail({
    subject: `Request awaiting approval: ${task.title}`,
    body: [
      "A new OnboardIQ request is waiting for manager review.",
      "",
      `Title: ${task.title}`,
      `Category: ${task.category}`,
      `Location: ${task.location}`,
      `Submitted: ${task.createdAt.toLocaleString("en-IN")}`,
      "",
      "Request details:",
      task.description,
      "",
      `Review it in the local OnboardIQ app: ${process.env.ONBOARDIQ_APP_URL?.trim() || "http://localhost:3000"}`,
      "This message was sent to the configured personal Gmail address. No Wipro system was contacted.",
    ].join("\n"),
  });
}
