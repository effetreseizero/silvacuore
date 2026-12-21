const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const nodemailer = require("nodemailer");

const smtpPass = defineSecret("SMTP_PASS");
const smtpHost = defineString("SMTP_HOST", { default: "smtp.gmail.com" });
const smtpUser = defineString("SMTP_USER");
const mailingListRecipient = defineString("MAIL_RECIPIENT");

exports.sendToMailingList = onCall(
  {
    region: "europe-west1",
    secrets: [smtpPass],
    maxInstances: 5,
    // enforceAppCheck: true, // Decommenta se attivi anche Firebase App Check
  },
  async (request) => {
    // 1. Verifica che l'utente sia autenticato su Firebase Auth
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "Devi effettuare il login per inviare un messaggio."
      );
    }

    // 2. Estrae i dati inviati dall'app (sono in request.data, non req.body)
    const { senderName, message } = request.data || {};
    const userEmail = request.auth.token.email; // Email reale presa dal token Auth

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      throw new HttpsError("invalid-argument", "Il messaggio è obbligatorio.");
    }

    if (message.length > 5000) {
      throw new HttpsError("invalid-argument", "Messaggio troppo lungo.");
    }

    try {
      const user = smtpUser.value();
      const recipient = mailingListRecipient.value();
      const password = smtpPass.value();

      if (!user || !recipient || !password) {
        throw new Error("SMTP_USER, MAIL_RECIPIENT, and SMTP_PASS must be configured.");
      }

      const transporter = nodemailer.createTransport({
        host: smtpHost.value(),
        port: 465,
        secure: true,
        auth: {
          user,
          pass: password,
        },
      });

      await transporter.sendMail({
        from: `"App Ionic" <${user}>`,
        to: recipient,
        replyTo: userEmail || undefined,
        subject: `Nuovo messaggio da ${senderName || userEmail || "Utente"}`,
        html: `<p><strong>Utente:</strong> ${senderName || "N/D"} (${userEmail || "N/D"})</p>
               <p><strong>UID:</strong> ${request.auth.uid}</p>
               <hr>
               <p>${message}</p>`,
      });

      return { success: true };
    } catch (err) {
      console.error("Errore SMTP:", err);
      throw new HttpsError("internal", "Errore durante l'invio dell'email.");
    }
  }
);
