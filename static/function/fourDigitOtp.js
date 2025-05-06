const staticStatus = require("../status");
const staticStatusCode = require("../statusCode");

const generateFourDigitOTP = async () => {
    try {
        return Math.floor(1000 + Math.random() * 9000);
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

module.exports = { generateFourDigitOTP };