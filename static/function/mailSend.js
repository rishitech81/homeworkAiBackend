const staticMessage = require("../message");
const staticStatus = require("../status");

const nodemailer = require("nodemailer");

const env = require("dotenv");
env.config();
const envHost = process.env.DEV_MODE === "true" ? process.env.DEV_HOST : process.env.PROD_HOST;
const envEmail = process.env.DEV_MODE === "true" ? process.env.DEV_EMAIL : process.env.PROD_EMAIL;
const envPassword = process.env.DEV_MODE === "true" ? process.env.DEV_PASSWORD : process.env.PROD_PASSWORD;

const sendEmail = async (subject, message, email) => {
    try {
        const transporter = nodemailer.createTransport({
            "host": envHost,
            "port": 465,
            "secure": staticStatus?.TRUE,
            "auth": {
                "user": envEmail,
                "pass": envPassword
            }
        });
        const mailOptions = {
            "from": envEmail,
            "to": email,
            "subject": subject,
            "html": message,
        };
        const sendEmailData = await transporter.sendMail(mailOptions);
        if (!sendEmailData) {
            return {
                "status": staticStatus?.FALSE,
                "message": staticMessage?.MAIL_NOT_SEND
            };
        } else {
            return {
                "status": staticStatus?.TRUE
            };
        }
    } catch (error) {
        return {
            "status": staticStatus?.FALSE,
            "message": `${error}`
        };
    }
};

module.exports = {
    sendEmail
};
