"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const nodemailer = require('nodemailer');
function createTransporter() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) {
        return null;
    }
    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
    });
}
async function sendEmail({ to, subject, text }) {
    const transporter = createTransporter();
    if (!transporter) {
        return {
            mode: 'simulated',
            accepted: [to],
            message: 'SMTP not configured, email send simulated'
        };
    }
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;
    const info = await transporter.sendMail({
        from,
        to,
        subject,
        text
    });
    return {
        mode: 'smtp',
        messageId: info.messageId,
        accepted: info.accepted || [],
        rejected: info.rejected || []
    };
}
module.exports = { sendEmail };
