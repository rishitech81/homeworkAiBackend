const { Op } = require("sequelize");
const moment = require("moment");
const crypto = require("crypto");
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken");
const excelJS = require("exceljs");

const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");
const staticFrequency = require("../static/frequency");

const { User, UserToken, UserSubscription, Otp, ChatHistory, Subscription } = require("../models/indexModel");

const env = require("dotenv");
env.config();
const envAccessToken = process.env.ACCESS_TOKEN;
const envRefreshToken = process.env.REFRESH_TOKEN;

const { sendEmail } = require("../static/function/mailSend");
const { validateUser } = require("../middleware/validation");
const { generateOTP } = require("../static/function/generateOtp");
const { generateFourDigitOTP } = require("../static/function/fourDigitOtp");

const isExistEmail = async (email) => {
    try {
        const existEmail = await User.findOne({ "where": { "email": email } });
        if (existEmail && Object?.keys(existEmail)?.length > staticStatus?.ZERO) {
            return existEmail;
        }
        else {
            return {
                "status": staticStatus.FALSE,
                "message": staticMessage.EMAIL_NOT_EXIST
            };
        }
    } catch (error) {
        return {
            "status": staticStatus.FALSE,
            "message": `${error}`
        };
    }
};

const registration = async (req, res) => {
    try {
        const id = crypto.randomBytes(6).toString("hex");
        const userType = staticUser?.USER;
        const data = {
            "id": id,
            "name": req?.body?.userName,
            "email": req?.body?.email,
            "password": req?.body?.password,
            "contactNumber": req?.body?.contactNumber,
            "address": req?.body?.address,
            "userType": req?.body?.userType || userType,
            "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
        };

        const validation = await validateUser(data);
        if (validation?.status === staticStatus.FALSE) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus.FALSE,
                    "message": validation.message
                });
        } else {
            const existEmail = await isExistEmail(data.email);
            if (existEmail?.status !== staticStatus?.FALSE) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.EMAIL_EXIST
                    });
            } else {
                const salt = 10;
                const hashPassword = await bcrypt.hash(data?.password, salt);
                if (hashPassword) {
                    delete data["password"];
                    Object.assign(data, { "password": hashPassword });
                    if (data?.userType === staticUser?.ADMIN) {
                        const userCreate = await User.create(data);
                        if (userCreate && Object?.keys(userCreate)?.length > staticStatus?.ZERO) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus.TRUE,
                                    "message": staticMessage.REGISTRATION_SUCCESS
                                });
                        } else {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus.FALSE,
                                    "message": staticMessage.REGISTRATION_NOT_SUCCESS
                                });
                        }
                    } else {
                        const otp = await generateFourDigitOTP();
                        const expiresAt = moment().add(2, "minutes").toDate(); // 2 minutes from now
                        const [otpRecord, created] = await Otp.findOrCreate({
                            "where": { "email": data?.email },
                            "defaults": {
                                "id": crypto.randomBytes(6).toString("hex"),
                                "userId": data?.id,
                                "email": data?.email,
                                "otp": otp,
                                "expiresAt": expiresAt,
                                "createdAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                            },
                        });
                        if (!created) {
                            await otpRecord.update({
                                "otp": otp,
                                "expiresAt": expiresAt,
                                "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                            });
                        }

                        const subject = "Dear sir/ma'am your otp";
                        const message = `Hi ${data?.name},
                            <br>
                            Your One-Time Password (OTP) for accessing the AI Admin Panel is:
                            <br>
                            ${otp}
                            <br>
                            Please do not share this code with anyone.
                            <br>
                            If you did not request this, please ignore this email.
                            <br>
                            Thank you,
                            AI Admin Team.`;
                        const emailSend = await sendEmail(subject, message, data?.email);
                        const userCreate = await User.create(data);
                        if (emailSend?.status === staticStatus?.TRUE && userCreate && Object?.keys(userCreate)?.length > staticStatus?.ZERO) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.TRUE,
                                    "message": staticMessage?.OTP_SEND
                                });
                        } else {
                            return res.status(staticStatusCode?.badRequest)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "message": staticMessage?.OTP_NOT_SEND
                                });
                        }
                    }
                } else {
                    return res.status(staticStatusCode?.InternalServerError)
                        .json({
                            "status": staticStatus.FALSE,
                            "message": staticMessage.SOMETHING_WENT_WRONG
                        });
                }
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const existEmailOrPassword = async (data) => {
    try {
        const emailOrPasswordExist = await User.findOne({ "where": { "email": data?.email } }, { "_id": 0, "email": 1, "password": 1 });
        if (emailOrPasswordExist && Object?.keys(emailOrPasswordExist)?.length > staticStatus?.ZERO) {
            let passwordCompare = await bcrypt.compare(data?.password, emailOrPasswordExist?.password);
            if (passwordCompare === staticStatus?.TRUE) {
                return {
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.LOGIN_SUCCESS
                };
            } else {
                return {
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.WRONG_EMAIL_OR_PASSWORD
                };
            }
        } else {
            return {
                "status": staticStatus?.FALSE,
                "message": staticMessage?.WRONG_EMAIL_OR_PASSWORD
            };
        }
    } catch (error) {
        return {
            "status": staticStatus?.FALSE,
            "message": `${error}`
        };
    }
};

const adminLogin = async (req, res) => {
    try {
        const loginData = {
            "email": req?.body?.email,
            "password": req?.body?.password
        };
        const typeAdmin = await User.findOne({ "where": { "email": loginData?.email, "userType": staticUser?.ADMIN } });
        if (typeAdmin) {
            const findEmail = await isExistEmail(loginData?.email);
            if (findEmail?.status === staticStatus?.FALSE) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.WRONG_EMAIL_OR_PASSWORD
                    });
            } else {
                const checkEmailOrPassword = await existEmailOrPassword(loginData);
                if (checkEmailOrPassword?.status === staticStatus?.TRUE) {
                    const payload = {
                        "id": findEmail?.id,
                        "name": findEmail?.name,
                        "email": findEmail?.email,
                        "userType": findEmail?.userType
                    };
                    const accessTokenSecret = jwt.sign(payload, envAccessToken, {});
                    if (!accessTokenSecret && Object.keys(accessTokenSecret).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }

                    const refreshTokenSecret = jwt.sign(payload, envRefreshToken, {});
                    if (!refreshTokenSecret && Object.keys(refreshTokenSecret).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }

                    const userTokenData = await UserToken.findOne({ "where": { "id": findEmail?.id } });
                    if (userTokenData && Object.keys(userTokenData).length > staticStatus?.ZERO) {
                        await UserToken.destroy({ "where": { "id": findEmail?.id } });
                    }
                    const addUserToken = await UserToken.create({
                        "id": findEmail?.id,
                        "email": findEmail?.email,
                        "accessToken": accessTokenSecret,
                        "refreshToken": refreshTokenSecret,
                        "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    });
                    if (!addUserToken && Object.keys(addUserToken).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }
                    const userData = findEmail.get({ "plain": true });
                    delete userData.password;
                    delete userData.useSubscription;
                    Object.assign(userData, {
                        "accessToken": accessTokenSecret,
                        "refreshToken": refreshTokenSecret
                    });
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.LOGIN_SUCCESS,
                            "data": userData
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": checkEmailOrPassword?.status,
                            "message": checkEmailOrPassword?.message
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.WRONG_EMAIL_OR_PASSWORD
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const userLogin = async (req, res) => {
    try {
        const loginData = {
            "email": req?.body?.email,
            "password": req?.body?.password
        };
        const typeUser = await User.findOne({ "where": { "email": loginData?.email, "userType": staticUser?.USER } });
        if (typeUser) {
            const findEmail = await isExistEmail(loginData?.email);
            if (findEmail?.status === staticStatus?.FALSE) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.WRONG_EMAIL_OR_PASSWORD
                    });
            } else {
                const checkEmailOrPassword = await existEmailOrPassword(loginData);
                if (checkEmailOrPassword?.status === staticStatus?.TRUE) {
                    const payload = {
                        "id": findEmail?.id,
                        "name": findEmail?.name,
                        "email": findEmail?.email,
                        "userType": findEmail?.userType
                    };
                    const accessTokenSecret = jwt.sign(payload, envAccessToken, {});
                    if (!accessTokenSecret && Object.keys(accessTokenSecret).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }

                    const refreshTokenSecret = jwt.sign(payload, envRefreshToken, {});
                    if (!refreshTokenSecret && Object.keys(refreshTokenSecret).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }

                    const userTokenData = await UserToken.findOne({ "where": { "id": findEmail?.id } });
                    if (userTokenData && Object.keys(userTokenData).length > staticStatus?.ZERO) {
                        await UserToken.destroy({ "where": { "id": findEmail?.id } });
                    }
                    const addUserToken = await UserToken.create({
                        "id": findEmail?.id,
                        "email": findEmail?.email,
                        "accessToken": accessTokenSecret,
                        "refreshToken": refreshTokenSecret,
                        "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    });
                    if (!addUserToken && Object.keys(addUserToken).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }
                    const userData = findEmail.get({ "plain": true });
                    delete userData.password;
                    Object.assign(userData, {
                        "accessToken": accessTokenSecret,
                        "refreshToken": refreshTokenSecret
                    });
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.LOGIN_SUCCESS,
                            "data": userData
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": checkEmailOrPassword?.status,
                            "message": checkEmailOrPassword?.message
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.WRONG_EMAIL_OR_PASSWORD
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const update = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const id = req?.user?.id;

            const user = await User.findOne({ "where": { "id": id } });
            if (!user) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                const updateResult = await User.update(
                    {
                        "name": req?.body?.userName,
                        "contactNumber": req?.body?.contactNumber,
                        "address": req?.body?.address,
                        "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    },
                    { "where": { "id": req?.user?.id } }
                );
                if (updateResult[0] > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.UPDATE_SUCCESS
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.UPDATE_NOT_SUCCESS
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const getAll = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const { page, limit, search, filter, sortBy, sortOrder } = req.query;
            const offset = (page - 1) * limit;

            const whereUser = {
                "userType": "user"
            };
            if (search) {
                whereUser[Op.or] = [
                    { "name": { [Op.like]: `%${search}%` } },
                    { "email": { [Op.like]: `%${search}%` } },
                    { "isActive": { [Op.like]: `%${search}%` } },
                    { "contactNumber": { [Op.like]: `%${search}%` } }
                ];
            }

            if (filter === "true" || filter === "false") {
                whereUser.useSubscription = filter === "true";
            }

            const validSortFields = ["name", "email", "contactNumber", "createdAt"];
            const order = [];

            if (validSortFields.includes(sortBy) && (sortOrder === "asc" || sortOrder === "desc")) {
                order.push([sortBy, sortOrder]);
            } else {
                order.push(["createdAt", "DESC"]);
            }

            const usersWithSubscription = await User.findAndCountAll({
                "where": whereUser,
                "attributes": { "exclude": ["password"] },
                "include": [
                    {
                        "model": UserSubscription,
                        "as": "userSubscription",
                        "attributes": ["id", "subscriptionId", "activeDate", "expireDate", "durationInDays", "status"]
                    }
                ],
                // "offset": parseInt(offset),
                // "limit": parseInt(limit),
                ...(page && limit ? { offset, limit: parseInt(limit) } : {}),
                "order": order,
                "distinct": true
            });

            if (usersWithSubscription?.count > 0) {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.USER_ARE_FOUND,
                    ...(page && limit
                        ? {
                            "page": parseInt(page),
                            "totalRows": usersWithSubscription?.count,
                            "rows": usersWithSubscription?.rows
                        }
                        : {
                            "totalRows": usersWithSubscription?.count,
                            "rows": usersWithSubscription?.rows
                        })
                });
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USERS_ARE_NOT_FOUND
                    });
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const get = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER) {
            let userId;
            if (req?.user?.userType === staticUser?.ADMIN) {
                userId = req.query?.userId;
            } else {
                userId = req?.user?.id;
            }
            const userData = await User.findOne({
                "where": { "id": userId },
                "attributes": { "exclude": ["password"] },
                "include": [
                    {
                        "model": UserSubscription,
                        "as": "userSubscription",
                        "attributes": ["id", "subscriptionId", "activeDate", "expireDate", "durationInDays"]
                    },
                    {
                        "model": ChatHistory,
                        "as": "userPrompt",
                        "attributes": ["id", "subject", "chapterName", "title", "chatContent", "createdAt"],
                        "order": [["createdAt", "DESC"]]
                    }
                ]
            });
            if (!userData) {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.USER_NOT_FOUND
                });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.USER_FOUND,
                    "data": userData
                });
            }
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                "status": staticStatus?.FALSE,
                "message": staticMessage?.UNAUTHORIZED
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            "status": staticStatus?.FALSE,
            "message": `${error}`
        });
    }
};

const updatePassword = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const { oldPassword, newPassword, confirmPassword } = req?.body;

            if (!oldPassword || !newPassword || !confirmPassword) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.PROVIDE_ALL_DATA
                    });
            } else {
                if (oldPassword !== newPassword) {
                    const user = await User.findOne({ "where": { "id": req?.user?.id } });
                    if (!user) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.USER_NOT_FOUND
                            });
                    } else {
                        const isMatch = await bcrypt.compare(oldPassword, user?.password);
                        if (!isMatch) {
                            return res.status(staticStatusCode?.badRequest)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "message": staticMessage?.OLD_PASSWORD_NOT_MATCH
                                });
                        } else {
                            if (newPassword !== confirmPassword) {
                                return res.status(staticStatusCode?.badRequest)
                                    .json({
                                        "status": staticStatus?.FALSE,
                                        "message": staticMessage?.NEW_PASSWORD_AND_CONFIRM_PASSWORD_NOT_SAME
                                    });
                            } else {
                                const salt = 10;
                                const hashedPassword = await bcrypt.hash(newPassword, salt);
                                const updateResult = await User.update(
                                    {
                                        "password": hashedPassword,
                                        "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                                    },
                                    { "where": { "id": req?.user?.id } }
                                );
                                if (updateResult[0] > 0) {
                                    return res.status(staticStatusCode?.ok)
                                        .json({
                                            "status": staticStatus?.TRUE,
                                            "message": staticMessage?.PASSWORD_UPDATE
                                        });
                                } else {
                                    return res.status(staticStatusCode?.ok)
                                        .json({
                                            "status": staticStatus?.FALSE,
                                            "message": staticMessage?.PASSWORD_NOT_UPDATE
                                        });
                                }
                            }
                        }
                    }
                } else {
                    return res.status(staticStatusCode?.badRequest)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.OLD_PASSWORD_AND_NEW_PASSWORD_ARE_SAME
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const forgetPassword = async (req, res) => {
    try {
        const email = req?.body?.email;
        const findUser = await User.findOne({ "where": { "email": email } });
        if (!findUser) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.USER_NOT_FOUND,
                });
        } else {
            const otp = await generateOTP();
            const [otpRecord, created] = await Otp.findOrCreate({
                "where": { email },
                "defaults": {
                    "id": crypto.randomBytes(6).toString("hex"),
                    "userId": findUser?.id,
                    "email": findUser?.email,
                    "otp": otp,
                    "createdAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                },
            });
            if (!created) {
                await otpRecord.update({
                    "otp": otp,
                    "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                });
            }

            const subject = "Dear sir/ma'am your otp";
            const message = `Hi ${findUser?.name},
                            <br>
                            Your One-Time Password (OTP) for accessing the AI Admin Panel is:
                            <br>
                            ${otp}
                            <br>
                            Please do not share this code with anyone.
                            <br>
                            If you did not request this, please ignore this email.
                            <br>
                            Thank you,
                            AI Admin Team.`;
            const emailSend = await sendEmail(subject, message, findUser?.email);
            if (emailSend?.status === staticStatus?.TRUE) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_SEND
                    });
            } else {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.OTP_NOT_SEND
                    });
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`,
            });
    }
};

const resendOtp = async (req, res) => {
    try {
        const email = req?.body?.email;
        const findUser = await User.findOne({ "where": { "email": email } });
        if (!findUser) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.USER_NOT_FOUND,
                });
        } else {
            const otp = await generateOTP();
            const [otpRecord, created] = await Otp.findOrCreate({
                "where": { email },
                "defaults": {
                    "id": crypto.randomBytes(6).toString("hex"),
                    "userId": findUser?.id,
                    "email": findUser?.email,
                    "otp": otp,
                    "createdAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                },
            });
            if (!created) {
                await otpRecord.update({
                    "otp": otp,
                    "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                });
            }

            const subject = "Dear sir/ma'am your otp";
            const message = `Hi ${findUser?.name},
                            <br>
                            Your One-Time Password (OTP) for accessing the AI Admin Panel is:
                            <br>
                            ${otp}
                            <br>
                            Please do not share this code with anyone.
                            <br>
                            If you did not request this, please ignore this email.
                            <br>
                            Thank you,
                            AI Admin Team.`;
            const emailSend = await sendEmail(subject, message, findUser?.email);
            if (emailSend?.status === staticStatus?.TRUE) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_SEND
                    });
            } else {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.OTP_NOT_SEND
                    });
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`,
            });
    }
};

const resendLoginOtp = async (req, res) => {
    try {
        const email = req?.body?.email;
        const findUser = await User.findOne({ "where": { "email": email } });
        if (!findUser) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.USER_NOT_FOUND,
                });
        } else {
            const otp = await generateFourDigitOTP();
            const expiresAt = moment().add(2, "minutes").toDate(); // 2 minutes from now
            const [otpRecord, created] = await Otp.findOrCreate({
                "where": { email },
                "defaults": {
                    "id": crypto.randomBytes(6).toString("hex"),
                    "userId": findUser?.id,
                    "email": findUser?.email,
                    "otp": otp,
                    "expiresAt": expiresAt,
                    "createdAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                },
            });
            if (!created) {
                await otpRecord.update({
                    "otp": otp,
                    "expiresAt": expiresAt,
                    "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                });
            }

            const subject = "Dear sir/ma'am your otp";
            const message = `Hi ${findUser?.name},
                            <br>
                            Your One-Time Password (OTP) for accessing the AI Admin Panel is:
                            <br>
                            ${otp}
                            <br>
                            Please do not share this code with anyone.
                            <br>
                            If you did not request this, please ignore this email.
                            <br>
                            Thank you,
                            AI Admin Team.`;
            const emailSend = await sendEmail(subject, message, findUser?.email);
            if (emailSend?.status === staticStatus?.TRUE) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_SEND
                    });
            } else {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.OTP_NOT_SEND
                    });
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`,
            });
    }
};

const matchOtp = async (req, res) => {
    try {
        const { email, otp } = req?.body;

        if (!email && !otp) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_EMAIL_OTP
                });
        } else if (!email) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_EMAIL
                });
        } else if (!otp) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_OTP
                });
        } else {
            const findUser = await User.findOne({ "where": { "email": email } });
            if (!findUser) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                const findOtp = await Otp.findOne({ "where": { "email": email, "otp": otp } });
                if (!findOtp) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.OTP_NOT_MATCH
                        });
                } else {
                    await Otp.destroy({ "where": { "email": email } });

                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.OTP_MATCH
                        });
                }
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const changePassword = async (req, res) => {
    try {
        const { email, newPassword, confirmPassword } = req?.body;
        if (!email && !newPassword && !confirmPassword) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_EMAIL_NEW_CONFIRM_PASSWORD
                });
        } else if (!email) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_EMAIL
                });
        } else if (!newPassword) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_NEW_PASSWORD
                });
        } else if (!confirmPassword) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_CONFIRM_PASSWORD
                });
        } else {
            const findUser = await User.findOne({ "where": { "email": email } });
            if (!findUser) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                const isMatch = await bcrypt.compare(newPassword, findUser?.password);
                if (!isMatch) {
                    if (newPassword !== confirmPassword) {
                        return res.status(staticStatusCode?.badRequest)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.NEW_PASSWORD_AND_CONFIRM_PASSWORD_NOT_SAME
                            });
                    } else {
                        const salt = 10;
                        const hashNewPassword = await bcrypt.hash(newPassword, salt);
                        const updateUser = await User.update(
                            {
                                "password": hashNewPassword,
                                "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss"),
                            },
                            { "where": { "email": findUser?.email } }
                        );
                        const subject = "Dear sir/ma'am your new password";
                        const message = `Hi ${findUser?.name},
                            <br>
                            Your password is update successfully.
                            <br>
                            If you did not request this, please ignore this email.
                            <br>
                            Thank you,
                            AI Admin Team.`;
                        const emailSend = await sendEmail(subject, message, findUser?.email);
                        if (updateUser[0] > 0 && emailSend.status === staticStatus?.TRUE) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.TRUE,
                                    "message": staticMessage?.PASSWORD_UPDATE,
                                });
                        } else {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "message": staticMessage?.PASSWORD_NOT_UPDATE,
                                });
                        }
                    }
                } else {
                    return res.status(staticStatusCode?.badRequest)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.OLD_PASSWORD_AND_NEW_PASSWORD_ARE_SAME
                        });
                }
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const refreshLogin = async (req, res) => {
    try {
        const token = req?.body?.token;
        const checkToken = jwt.verify(token, envRefreshToken);
        if (!checkToken) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.INVALID_USER
                });
        } else {
            const tokenDetails = await UserToken.findOne({ "where": { "refreshToken": token } });
            if (!tokenDetails) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.INVALID_USER
                    });
            } else {
                const findUser = await User.findOne({
                    "where": { "id": tokenDetails?.id },
                    "attributes": { "exclude": ["password"] }
                });
                if (!findUser) {
                    return res.status(staticStatusCode?.dataNotFound)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.INVALID_USER
                        });
                } else {
                    const payload = {
                        "id": findUser?.id,
                        "name": findUser?.name,
                        "email": findUser?.email,
                        "userType": findUser?.userType
                    };

                    const accessTokenSecret = jwt.sign(payload, envAccessToken);
                    await UserToken.update(
                        { "accessToken": accessTokenSecret },
                        { "where": { "id": findUser?.id } }
                    );

                    const latestUserData = findUser.get({ "plain": true });
                    if (latestUserData) {
                        Object.assign(latestUserData, {
                            "accessToken": accessTokenSecret,
                            "refreshToken": tokenDetails?.refreshToken
                        });
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.TRUE,
                                "message": staticMessage?.LOGIN_SUCCESS,
                                "isFresh": staticStatus?.TRUE,
                                "data": latestUserData
                            });
                    } else {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.LOGIN_SUCCESS,
                                "isFresh": staticStatus?.TRUE
                            });
                    }
                }
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const updateActiveStatus = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN)) {
            const userId = req?.body?.userId;
            const isActive = req?.body?.isActive;
            const user = await User.findOne({ "where": { "id": userId } });
            if (!user) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                const updateResult = await User.update(
                    {
                        "isActive": isActive,
                        "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    },
                    { "where": { "id": userId } }
                );
                if (updateResult[0] > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.UPDATE_SUCCESS
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.UPDATE_NOT_SUCCESS
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const downloadUserDetails = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const { search, filter } = req.query;

            const whereUser = {
                "userType": "user"
            };

            if (search) {
                whereUser[Op.or] = [
                    { "name": { [Op.like]: `%${search}%` } },
                    { "email": { [Op.like]: `%${search}%` } },
                    { "isActive": { [Op.like]: `%${search}%` } },
                    { "contactNumber": { [Op.like]: `%${search}%` } }
                ];
            }

            if (filter === "true" || filter === "false") {
                whereUser.useSubscription = filter === "true";
            }

            const users = await User.findAll({
                "where": whereUser,
                "attributes": { "exclude": ["password"] },
                "include": [
                    {
                        "model": UserSubscription,
                        "where": {
                            "status": staticFrequency?.ACTIVE
                        },
                        "as": "userSubscription",
                        "attributes": ["id", "subscriptionId", "activeDate", "expireDate", "durationInDays", "status"]
                    }
                ],
                "order": [["createdAt", "DESC"]]
            });
            // console.log(users)
            if (!users || users.length === 0) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            }

            // Create Excel workbook
            const workbook = new excelJS.Workbook();
            const worksheet = workbook.addWorksheet("User Details");

            // Define headers
            worksheet.columns = [
                { "header": "Sl No", "key": "sl_no" },
                { "header": "Name", "key": "name", "width": 30 },
                { "header": "Email", "key": "email", "width": 30 },
                { "header": "Contact Number", "key": "contactNumber", "width": 20 },
                { "header": "User Is Active", "key": "isActive", "width": 15 },
                { "header": "Registration Date", "key": "createdAt", "width": 25 },
                { "header": "Used Subscription", "key": "useSubscription", "width": 20 },
                { "header": "Subscription Start", "key": "activeDate", "width": 25 },
                { "header": "Subscription Expire", "key": "expireDate", "width": 25 },
                { "header": "Duration (Days)", "key": "durationInDays", "width": 20 },
                { "header": "Subscription Status", "key": "status", "width": 20 },
            ];

            let counter = 1;
            users.forEach(user => {
                const subscription = user.userSubscription?.[0];
                const activeDate = subscription?.activeDate
                    ? moment(subscription.activeDate).format("YYYY-MM-DD HH:mm:ss")
                    : "N/A";
                const expireDate = subscription?.expireDate
                    ? moment(subscription.expireDate).format("YYYY-MM-DD HH:mm:ss")
                    : "N/A";
                const duration = subscription?.durationInDays || "N/A";
                const status = subscription?.status || "N/A";

                worksheet.addRow({
                    "sl_no": counter++,
                    "name": user?.name,
                    "email": user?.email,
                    "contactNumber": user?.contactNumber,
                    "isActive": user?.isActive ? "Yes" : "No",
                    "createdAt": moment(user?.createdAt).format("YYYY-MM-DD HH:mm:ss"),
                    "useSubscription": user?.useSubscription ? "Yes" : "No",
                    "activeDate": activeDate || "N/A",
                    "expireDate": expireDate || "N/A",
                    "durationInDays": duration || "N/A",
                    "status": status || "N/A"

                });
            });

            worksheet.getRow(1).eachCell(cell => {
                cell.font = { "bold": true };
            });

            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );
            res.setHeader("Content-Disposition", "attachment; filename=UserDetails.xlsx");

            await workbook.xlsx.write(res);
            res.status(staticStatus?.ok);
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const getDetails = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const { page, limit, userId } = req?.query;
            const filter = req?.query?.filter.toLowerCase();
            const offset = (page - 1) * limit;

            if (filter === "subscription") {
                const userSubscriptions = await UserSubscription.findAndCountAll({
                    "where": { "userId": userId },
                    "include": [
                        {
                            "model": Subscription,
                            "as": "subscription",
                            "attributes": ["id", "title", "description", "price", "frequency", "currency"]
                        }
                    ],
                    "offset": parseInt(offset),
                    "limit": parseInt(limit),
                    "order": [["activeDate", "ASC"]],
                    "distinct": true
                });

                if (userSubscriptions?.count > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.SUBSCRIPTIONS_FOUND,
                            "page": parseInt(page),
                            "totalRows": userSubscriptions?.count,
                            "rows": userSubscriptions?.rows
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SUBSCRIPTIONS_NOT_FOUND
                        });
                }
            } else if (filter === "subject") {
                const userSubjects = await ChatHistory.findAndCountAll({
                    "where": { "userId": userId },
                    "offset": parseInt(offset),
                    "limit": parseInt(limit),
                    "order": [["createdAt", "DESC"]],
                    "distinct": true
                });

                if (userSubjects?.count > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.SUBJECTS_FOUND,
                            "page": parseInt(page),
                            "totalRows": userSubjects?.count,
                            "rows": userSubjects?.rows
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SUBJECTS_NOT_FOUND
                        });
                }
            } else if (filter === "prompts") {
                const userPrompts = await ChatHistory.findAndCountAll({
                    "where": { "userId": userId },
                    "offset": parseInt(offset),
                    "limit": parseInt(limit),
                    "order": [["createdAt", "DESC"]],
                    "distinct": true
                });

                if (userPrompts?.count > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.PROMPTS_ARE_FOUND,
                            "page": parseInt(page),
                            "totalRows": userPrompts?.count,
                            "rows": userPrompts?.rows
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.PROMPTS_ARE_NOT_FOUND
                        });
                }
            } else {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SOMETHING_WENT_WRONG
                    });
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const deleteUser = async (req, res) => {
    try {
        const id = req?.body?.id;
        const user = await User.findOne({ "where": { "id": id } });
        if (!user) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.USER_NOT_FOUND
                });
        } else {
            const deleted = await User.destroy({ "where": { "id": id } });
            if (deleted > 0) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.DELETE_SUCCESS
                    });
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.DELETE_NOT_SUCCESS
                    });
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

module.exports = {
    registration,
    adminLogin,
    userLogin,
    getAll,
    get,
    update,
    updatePassword,
    forgetPassword,
    resendOtp,
    resendLoginOtp,
    matchOtp,
    changePassword,
    refreshLogin,
    updateActiveStatus,
    downloadUserDetails,
    getDetails,
    deleteUser
};