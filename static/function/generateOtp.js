const staticStatus = require("../status");
const staticStatusCode = require("../statusCode");

const generateOTP = async () => {
    try {
        return Math.floor(100000 + Math.random() * 900000);
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

module.exports = { generateOTP };