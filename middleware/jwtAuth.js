const jwt = require("jsonwebtoken");

const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");

const env = require("dotenv");
env.config();
const envAccessToken = process.env.ACCESS_TOKEN;

const jwtAuth = async (req, res, next) => {
    if (req?.headers?.authorization && req?.headers?.authorization !== undefined) {
        try {
            const [scheme, token] = req.headers.authorization.split(" ");
            if (scheme !== "Bearer" || !token) {
                return res.status(staticStatusCode?.unauthorized)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.UNAUTHORIZED
                    });
            } else {
                const result = jwt.verify(token, envAccessToken);
                result["token"] = token;
                req.user = result;
                next();
            }
        } catch (error) {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.SESSION_EXPIRED
                });
        }
    } else {
        return res.status(staticStatusCode?.unauthorized)
            .json({
                "status": staticStatus?.FALSE,
                "message": staticMessage?.UNAUTHORIZED
            });
    }
};

module.exports = { jwtAuth }