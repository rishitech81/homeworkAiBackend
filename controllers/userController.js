const { Op, fn, col, literal, ne } = require("sequelize");
const moment = require("moment");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const excelJS = require("exceljs");
const axios = require("axios");
const { OAuth2Client } = require("google-auth-library");
const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");
const staticFrequency = require("../static/frequency");
const staticProvider = require("../static/provider");
const { User, UserToken, UserSubscription, Otp, ChatHistory, Subscription, UserSubject, ChatData } = require("../models/indexModel");

const env = require("dotenv");
env.config();
const envAccessToken = process.env.ACCESS_TOKEN;
const envRefreshToken = process.env.REFRESH_TOKEN;
const envImageUrl = process.env.DEV_MODE === "true" ? process.env.DEV_IMAGE_URL : process.env.PROD_IMAGE_URL;

const { sendEmail } = require("../static/function/mailSend");
const { validateUser, validateUserPassword } = require("../middleware/validation");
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

const isExistName = async (req, res) => {
    try {
        const name = req?.body?.userName;
        const existUserName = await User.findOne({ "where": { "name": name } });
        if (existUserName && Object?.keys(existUserName)?.length > staticStatus?.ZERO) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.NAME_EXIST
                });
        } else {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.NAME_NOT_EXIST
                });
        }
    } catch (error) {
        return {
            "status": staticStatus.FALSE,
            "message": `${error}`
        };
    }
};

const isExistUserName = async (userName) => {
    try {
        const existUserName = await User.findOne({ "where": { "name": userName } });
        if (existUserName && Object?.keys(existUserName)?.length > staticStatus?.ZERO) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.NAME_EXIST
                });
        } else {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.NAME_NOT_EXIST
                });
        }
    } catch (error) {
        return {
            "status": staticStatus.FALSE,
            "message": `${error}`
        };
    }
};

//For admin & user
const registration = async (req, res) => {
    try {
        const id = crypto.randomBytes(6).toString("hex");
        const userType = staticUser?.USER;
        const data = {
            "id": id,
            "name": req?.body?.userName.toLowerCase(),
            "email": req?.body?.email,
            "password": req?.body?.password,
            "contactNumber": req?.body?.contactNumber,
            "address": req?.body?.address,
            "userType": req?.body?.userType || userType,
            "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
        };
        // if (data?.password) {
        const validation = await validateUser(data);
        if (validation?.status === staticStatus.FALSE) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus.FALSE,
                    "isSignUp": staticStatus?.TRUE,
                    "message": validation.message
                });
        } else {
            const validationPassword = await validateUserPassword({ "password": data?.password });
            if (validationPassword?.status === staticStatus.FALSE) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus.FALSE,
                        "isSignUp": staticStatus?.TRUE,
                        "message": validationPassword.message
                    });
            } else {
                const existEmail = await isExistUserName(data?.userName);
                if (existEmail?.status !== staticStatus?.FALSE) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isSignUp": staticStatus?.TRUE,
                            "message": staticMessage?.EMAIL_EXIST
                        });
                } else {
                    const existEmail = await isExistEmail(data?.email);
                    if (existEmail?.status !== staticStatus?.FALSE) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isSignUp": staticStatus?.TRUE,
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
                                            "isSignUp": staticStatus?.TRUE,
                                            "message": staticMessage.REGISTRATION_SUCCESS
                                        });
                                } else {
                                    return res.status(staticStatusCode?.ok)
                                        .json({
                                            "status": staticStatus.FALSE,
                                            "isSignUp": staticStatus?.TRUE,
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
                                            "isSignUp": staticStatus?.TRUE,
                                            "message": staticMessage?.OTP_SEND
                                        });
                                } else {
                                    return res.status(staticStatusCode?.badRequest)
                                        .json({
                                            "status": staticStatus?.FALSE,
                                            "isSignUp": staticStatus?.TRUE,
                                            "message": staticMessage?.OTP_NOT_SEND
                                        });
                                }
                            }
                        } else {
                            return res.status(staticStatusCode?.InternalServerError)
                                .json({
                                    "status": staticStatus.FALSE,
                                    "isSignUp": staticStatus?.TRUE,
                                    "message": staticMessage.SOMETHING_WENT_WRONG
                                });
                        }
                    }
                }
            }
        }
        // } else {
        //     return res.status(staticStatusCode?.badRequest)
        //         .json({
        //             "status": staticStatus.FALSE,
        //             "isSignUp": staticStatus?.TRUE,
        //             "message": staticMessage.PROVIDE_PASSWORD
        //         });
        // }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isSignUp": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

const existEmailOrPassword = async (data) => {
    try {
        const emailOrPasswordExist = await User.findOne({ "where": { "email": data?.email } }, { "_id": 0, "email": 1, "password": 1 });
        if (emailOrPasswordExist && Object?.keys(emailOrPasswordExist)?.length > staticStatus?.ZERO && emailOrPasswordExist?.password !== null) {
            let passwordCompare = await bcrypt.compare(data?.password, emailOrPasswordExist?.password);
            if (passwordCompare) {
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

//For admin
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

//for user
const verifyGoogleToken = async (token) => {
    try {
        const client = new OAuth2Client(token);
        const ticket = await client.verifyIdToken({
            "idToken": token
        });
        const payload = ticket.getPayload();
        return { "status": true, payload };
    } catch (error) {
        return { "status": false, "error": error.message };
    }
};

//For user
const userLogin = async (req, res) => {
    try {
        const provider = req?.body?.provider?.toLowerCase();
        if (provider === staticProvider?.GOOGLE) {
            const token = req?.body?.token;
            const verifyResult = await verifyGoogleToken(token);
            if (!verifyResult.status) {
                return res.status(staticStatusCode?.unauthorized)
                    .json({
                        "status": staticStatus.FALSE,
                        "isLogin": staticStatus?.TRUE,
                        "message": staticMessage?.INVALID_GOOGLE_TOKEN
                    });
            }

            const email = req?.body?.email || verifyResult?.payload?.email;
            let userName = "";
            if (email && typeof email === "string" && email.includes("@")) {
                userName = email.split("@")[0];
            } else {
                // Optional: handle error or log issue
                console.error("Invalid or missing email");
            }
            const findEmailData = await isExistEmail(email);
            if (findEmailData?.status === staticStatus?.FALSE) {
                const id = crypto.randomBytes(6).toString("hex");
                const data = {
                    "id": id,
                    "name": userName,
                    "email": email,
                    "contactNumber": req?.body?.contactNumber,
                    "profilePic": verifyResult?.payload?.picture,
                    "address": req?.body?.address,
                    "userType": staticUser?.USER,
                    "provider": provider,
                    "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                };
                const userCreate = await User.create(data);
                if (userCreate && Object?.keys(userCreate)?.length > staticStatus?.ZERO) {
                    const findEmail = await User.findOne({ "where": { "email": email } });
                    if (!findEmail) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    } else {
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
                                    "isLogin": staticStatus?.TRUE,
                                    "message": staticMessage?.LOGIN_FAILED
                                });
                        }

                        const refreshTokenSecret = jwt.sign(payload, envRefreshToken, {});
                        if (!refreshTokenSecret && Object.keys(refreshTokenSecret).length < staticStatus?.ZERO) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "isLogin": staticStatus?.TRUE,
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
                                    "isLogin": staticStatus?.TRUE,
                                    "message": staticMessage?.LOGIN_FAILED
                                });
                        }
                        const userData = findEmail.get({ "plain": true });
                        delete userData?.password;
                        Object.assign(userData, {
                            "accessToken": accessTokenSecret,
                            "refreshToken": refreshTokenSecret
                        });
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.TRUE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.LOGIN_SUCCESS,
                                "data": userData
                            });
                    }
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isLogin": staticStatus?.TRUE,
                            "message": staticMessage?.LOGIN_FAILED
                        });
                }
            } else {
                if (findEmailData?.userType === staticUser?.USER) {
                    if (findEmailData?.isActive === staticStatus?.FALSE) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.USER_NOT_ACTIVE,
                                "data": {
                                    "message": staticMessage?.USER_NOT_FOUND
                                }
                            });
                    }

                    if (findEmailData?.isDeleted === staticStatus?.TRUE) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.ACCOUNT_DELETED,
                                "data": {
                                    "message": staticMessage?.USER_NOT_FOUND
                                }
                            });
                    }

                    const payload = {
                        "id": findEmailData?.id,
                        "name": findEmailData?.name,
                        "email": findEmailData?.email,
                        "userType": findEmailData?.userType
                    };
                    const accessTokenSecret = jwt.sign(payload, envAccessToken, {});
                    if (!accessTokenSecret && Object.keys(accessTokenSecret).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }

                    const refreshTokenSecret = jwt.sign(payload, envRefreshToken, {});
                    if (!refreshTokenSecret && Object.keys(refreshTokenSecret).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }

                    const userTokenData = await UserToken.findOne({ "where": { "id": findEmailData?.id } });
                    if (userTokenData && Object.keys(userTokenData).length > staticStatus?.ZERO) {
                        await UserToken.destroy({ "where": { "id": findEmailData?.id } });
                    }
                    const addUserToken = await UserToken.create({
                        "id": findEmailData?.id,
                        "email": findEmailData?.email,
                        "accessToken": accessTokenSecret,
                        "refreshToken": refreshTokenSecret,
                        "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    });
                    if (!addUserToken && Object.keys(addUserToken).length < staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.LOGIN_FAILED
                            });
                    }
                    const userData = findEmailData.get({ "plain": true });
                    delete userData?.password;
                    Object.assign(userData, {
                        "accessToken": accessTokenSecret,
                        "refreshToken": refreshTokenSecret
                    });
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "isLogin": staticStatus?.TRUE,
                            "message": staticMessage?.LOGIN_SUCCESS,
                            "data": userData
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isLogin": staticStatus?.TRUE,
                            "message": staticMessage?.LOGIN_FAILED
                        });
                }
            }
        } else if (req?.body?.email && req?.body?.password) {
            const loginData = {
                "email": req?.body?.email,
                "password": req?.body?.password
            };
            const typeUser = await User.findOne({ "where": { "email": loginData?.email, "userType": staticUser?.USER } });
            if (typeUser) {
                if (typeUser?.isActive === staticStatus?.FALSE) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isLogin": staticStatus?.TRUE,
                            "message": staticMessage?.USER_NOT_ACTIVE,
                            "data": {
                                "message": staticMessage?.USER_NOT_FOUND
                            }
                        });
                } else {
                    if (typeUser?.verifyOtp === staticStatus?.FALSE) {
                        const otp = await generateFourDigitOTP();
                        const expiresAt = moment().add(2, "minutes").toDate(); // 2 minutes from now
                        const [otpRecord, created] = await Otp.findOrCreate({
                            "where": { "email": typeUser?.email },
                            "defaults": {
                                "id": crypto.randomBytes(6).toString("hex"),
                                "userId": typeUser?.id,
                                "email": typeUser?.email,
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
                        const message = `Hi ${typeUser?.name},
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
                        const emailSend = await sendEmail(subject, message, typeUser?.email);
                        if (emailSend?.status === staticStatus?.TRUE) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.TRUE,
                                    "isLogin": staticStatus?.TRUE,
                                    "message": staticMessage?.OTP_NOT_VERIFY
                                });
                        } else {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "isLogin": staticStatus?.TRUE,
                                    "message": staticMessage?.OTP_NOT_SEND
                                });
                        }
                    } else {
                        if (findEmailData?.isDeleted === staticStatus?.TRUE) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "isLogin": staticStatus?.TRUE,
                                    "message": staticMessage?.ACCOUNT_DELETED,
                                    "data": {
                                        "message": staticMessage?.USER_NOT_FOUND
                                    }
                                });
                        }
                        const checkEmailOrPassword = await existEmailOrPassword(loginData);
                        if (checkEmailOrPassword?.status === staticStatus?.TRUE) {
                            const payload = {
                                "id": typeUser?.id,
                                "name": typeUser?.name,
                                "email": typeUser?.email,
                                "userType": typeUser?.userType
                            };
                            const accessTokenSecret = jwt.sign(payload, envAccessToken, {});
                            if (!accessTokenSecret && Object.keys(accessTokenSecret).length < staticStatus?.ZERO) {
                                return res.status(staticStatusCode?.ok)
                                    .json({
                                        "status": staticStatus?.FALSE,
                                        "isLogin": staticStatus?.TRUE,
                                        "message": staticMessage?.LOGIN_FAILED
                                    });
                            }

                            const refreshTokenSecret = jwt.sign(payload, envRefreshToken, {});
                            if (!refreshTokenSecret && Object.keys(refreshTokenSecret).length < staticStatus?.ZERO) {
                                return res.status(staticStatusCode?.ok)
                                    .json({
                                        "status": staticStatus?.FALSE,
                                        "isLogin": staticStatus?.TRUE,
                                        "message": staticMessage?.LOGIN_FAILED
                                    });
                            }

                            const userTokenData = await UserToken.findOne({ "where": { "id": typeUser?.id } });
                            if (userTokenData && Object.keys(userTokenData).length > staticStatus?.ZERO) {
                                await UserToken.destroy({ "where": { "id": typeUser?.id } });
                            }
                            const addUserToken = await UserToken.create({
                                "id": typeUser?.id,
                                "email": typeUser?.email,
                                "accessToken": accessTokenSecret,
                                "refreshToken": refreshTokenSecret,
                                "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                            });
                            if (!addUserToken && Object.keys(addUserToken).length < staticStatus?.ZERO) {
                                return res.status(staticStatusCode?.ok)
                                    .json({
                                        "status": staticStatus?.FALSE,
                                        "isLogin": staticStatus?.TRUE,
                                        "message": staticMessage?.LOGIN_FAILED
                                    });
                            }
                            const userData = typeUser.get({ "plain": true });
                            delete userData?.password;
                            Object.assign(userData, {
                                "accessToken": accessTokenSecret,
                                "refreshToken": refreshTokenSecret
                            });
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.TRUE,
                                    "isLogin": staticStatus?.TRUE,
                                    "message": staticMessage?.LOGIN_SUCCESS,
                                    "data": userData
                                });
                        } else {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": checkEmailOrPassword?.status,
                                    "isLogin": staticStatus?.TRUE,
                                    "message": checkEmailOrPassword?.message
                                });
                        }
                    }
                }
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isLogin": staticStatus?.TRUE,
                        "message": staticMessage?.WRONG_EMAIL_OR_PASSWORD
                    });
            }
        } else {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isLogin": staticStatus?.TRUE,
                    "message": staticMessage?.SOMETHING_WENT_WRONG
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isLogin": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For user
const matchLoginOtp = async (req, res) => {
    try {
        const { email, otp } = req?.body;

        if (!email && !otp) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isMatchLoginOtp": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_EMAIL_OTP
                });
        } else if (!email) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isMatchLoginOtp": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_EMAIL
                });
        } else if (!otp) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isMatchLoginOtp": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_OTP
                });
        } else {
            const findUser = await User.findOne({ "where": { "email": email } });
            if (!findUser) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isMatchLoginOtp": staticStatus?.TRUE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                const findOtp = await Otp.findOne({ "where": { "email": email, "otp": otp } });
                if (!findOtp) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isMatchLoginOtp": staticStatus?.TRUE,
                            "message": staticMessage?.OTP_NOT_MATCH
                        });
                } else {
                    await Otp.destroy({ "where": { "email": email } });
                    await User.update({ "verifyOtp": staticStatus?.TRUE }, { "where": { "email": email } });
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "isMatchLoginOtp": staticStatus?.TRUE,
                            "message": staticMessage?.OTP_MATCH
                        });
                }
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isMatchLoginOtp": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For user
const resendLoginOtp = async (req, res) => {
    try {
        const email = req?.body?.email;
        const findUser = await User.findOne({ "where": { "email": email } });
        if (!findUser) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "isResendLoginOtp": staticStatus?.TRUE,
                    "message": staticMessage?.USER_NOT_FOUND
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
                        "isResendLoginOtp": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_SEND
                    });
            } else {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isResendLoginOtp": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_NOT_SEND
                    });
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isResendLoginOtp": staticStatus?.TRUE,
                "message": `${error}`,
            });
    }
};

//For admin & user
const update = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const id = req?.user?.id;

            const user = await User.findOne({ "where": { "id": id } });
            if (!user) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isUpdate": staticStatus?.TRUE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                if (req?.body?.contactNumber) {
                    const contactNumberExists = await User.findOne({
                        "where": {
                            "contactNumber": req?.body?.contactNumber,
                            "id": { [Op.ne]: id }
                        }
                    });
                    if (contactNumberExists) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isUpdate": staticStatus?.TRUE,
                                "message": staticMessage?.CONTACT_NO_EXIST
                            });
                    }
                }
                const updateResult = await User.update(
                    {
                        "name": req?.body?.userName,
                        "contactNumber": req?.body?.contactNumber,
                        "address": req?.body?.address,
                        "state": req?.body?.state,
                        "grade": req?.body?.grade,
                        "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    },
                    { "where": { "id": req?.user?.id } }
                );
                if (updateResult[0] > 0) {
                    const updatedUser = await User.findOne(
                        {
                            where: { id: req?.user?.id },
                            attributes: { exclude: ["password"] }
                        });
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "isUpdate": staticStatus?.TRUE,
                            "message": staticMessage?.UPDATE_SUCCESS,
                            "data": updatedUser
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isUpdate": staticStatus?.TRUE,
                            "message": staticMessage?.UPDATE_NOT_SUCCESS
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "isUpdate": staticStatus?.TRUE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isUpdate": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For admin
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
                        "as": "UserSubscription",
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

//For user details
const getUserDetails = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER) {
            let userId;
            // if (req?.user?.userType === staticUser?.ADMIN) {
            //     userId = req.query?.userId;
            // } else {
            userId = req?.user?.id;
            // }
            const userData = await User.findOne({
                "where": { "id": userId },
                "attributes": { "exclude": ["password"] }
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

//For user, subscription, prompts details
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
                        "as": "UserSubscription",
                        "attributes": ["id", "subscriptionId", "activeDate", "expireDate", "durationInDays", "status"],
                        "order": [["activeDate", "ASC"]]
                    },
                    {
                        "model": UserSubject,
                        "as": "UserSubject",
                        "attributes": ["id", "subject", "subjectImage", "chapterName", "createdAt"],
                        "order": [["createdAt", "DESC"]]
                    },
                    {
                        "model": ChatData,
                        "as": "ChatData",
                        "attributes": ["id", "userId", "chatId", "question", "answer", "file", "createdAt"],
                        // "separate": true,           // Required for pagination
                        // "limit": limit,
                        // "offset": offset,
                        "order": [["createdAt", "DESC"]], // Optional: sort by newest
                        "distinct": true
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

//For admin & user
const updatePassword = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const { oldPassword, newPassword, confirmPassword } = req?.body;

            if (!oldPassword || !newPassword || !confirmPassword) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isPasswordUpdate": staticStatus?.TRUE,
                        "message": staticMessage?.PROVIDE_ALL_DATA
                    });
            } else {
                if (oldPassword !== newPassword) {
                    const validationPassword = await validateUserPassword({ "password": newPassword });
                    if (validationPassword?.status === staticStatus.FALSE) {
                        return res.status(staticStatusCode?.badRequest)
                            .json({
                                "status": staticStatus.FALSE,
                                "isSignUp": staticStatus?.TRUE,
                                "message": validationPassword.message
                            });
                    } else {
                        const user = await User.findOne({ "where": { "id": req?.user?.id } });
                        if (!user) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "isPasswordUpdate": staticStatus?.TRUE,
                                    "message": staticMessage?.USER_NOT_FOUND
                                });
                        } else {
                            const isMatch = await bcrypt.compare(oldPassword, user?.password);
                            if (!isMatch) {
                                return res.status(staticStatusCode?.badRequest)
                                    .json({
                                        "status": staticStatus?.FALSE,
                                        "isPasswordUpdate": staticStatus?.TRUE,
                                        "message": staticMessage?.OLD_PASSWORD_NOT_MATCH
                                    });
                            } else {
                                if (newPassword !== confirmPassword) {
                                    return res.status(staticStatusCode?.badRequest)
                                        .json({
                                            "status": staticStatus?.FALSE,
                                            "isPasswordUpdate": staticStatus?.TRUE,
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
                                                "isPasswordUpdate": staticStatus?.TRUE,
                                                "message": staticMessage?.PASSWORD_UPDATE
                                            });
                                    } else {
                                        return res.status(staticStatusCode?.ok)
                                            .json({
                                                "status": staticStatus?.FALSE,
                                                "isPasswordUpdate": staticStatus?.TRUE,
                                                "message": staticMessage?.PASSWORD_NOT_UPDATE
                                            });
                                    }
                                }
                            }
                        }
                    }
                } else {
                    return res.status(staticStatusCode?.badRequest)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isPasswordUpdate": staticStatus?.TRUE,
                            "message": staticMessage?.OLD_PASSWORD_AND_NEW_PASSWORD_ARE_SAME
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "isPasswordUpdate": staticStatus?.TRUE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isPasswordUpdate": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For admin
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

//For admin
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

//For admin & user
const matchOtp = async (req, res) => {
    try {
        const { email, otp } = req?.body;

        if (!email && !otp) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isMatchOtp": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_EMAIL_OTP
                });
        } else if (!email) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isMatchOtp": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_EMAIL
                });
        } else if (!otp) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isMatchOtp": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_OTP
                });
        } else {
            const findUser = await User.findOne({ "where": { "email": email } });
            if (!findUser) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isMatchOtp": staticStatus?.TRUE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                const findOtp = await Otp.findOne({ "where": { "email": email, "otp": otp } });
                if (!findOtp) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isMatchOtp": staticStatus?.TRUE,
                            "message": staticMessage?.OTP_NOT_MATCH
                        });
                } else {
                    await Otp.destroy({ "where": { "email": email } });

                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "isMatchOtp": staticStatus?.TRUE,
                            "message": staticMessage?.OTP_MATCH
                        });
                }
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isMatchOtp": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For user
const forgetUserPassword = async (req, res) => {
    try {
        const email = req?.body?.email;
        const findUser = await User.findOne({ "where": { "email": email } });
        if (!findUser) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "isForgetPassword": staticStatus?.TRUE,
                    "message": staticMessage?.USER_NOT_FOUND
                });
        } else {
            const otp = await generateFourDigitOTP();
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
                        "isForgetPassword": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_SEND
                    });
            } else {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isForgetPassword": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_NOT_SEND
                    });
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isForgetPassword": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For user
const resendForgetPasswordOtp = async (req, res) => {
    try {
        const email = req?.body?.email;
        const findUser = await User.findOne({ "where": { "email": email } });
        if (!findUser) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "isResendForgetPasswordOtp": staticStatus?.TRUE,
                    "message": staticMessage?.USER_NOT_FOUND
                });
        } else {
            const otp = await generateFourDigitOTP()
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
                        "isResendForgetPasswordOtp": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_SEND
                    });
            } else {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isResendForgetPasswordOtp": staticStatus?.TRUE,
                        "message": staticMessage?.OTP_NOT_SEND
                    });
            }
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isResendForgetPasswordOtp": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For admin & user
const changePassword = async (req, res) => {
    try {
        const { email, newPassword, confirmPassword } = req?.body;
        if (!email && !newPassword && !confirmPassword) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isChangePassword": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_EMAIL_NEW_CONFIRM_PASSWORD
                });
        } else if (!email) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isChangePassword": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_EMAIL
                });
        } else if (!newPassword) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isChangePassword": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_NEW_PASSWORD
                });
        } else if (!confirmPassword) {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "isChangePassword": staticStatus?.TRUE,
                    "message": staticMessage?.PROVIDE_CONFIRM_PASSWORD
                });
        } else {
            const validationPassword = await validateUserPassword({ "password": newPassword });
            if (validationPassword?.status === staticStatus.FALSE) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus.FALSE,
                        "isSignUp": staticStatus?.TRUE,
                        "message": validationPassword.message
                    });
            } else {
                const findUser = await User.findOne({ "where": { "email": email } });
                if (!findUser) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isChangePassword": staticStatus?.TRUE,
                            "message": staticMessage?.USER_NOT_FOUND
                        });
                } else {
                    if (findUser?.password !== null) {
                        const isMatch = await bcrypt.compare(newPassword, findUser?.password);
                        if (isMatch) {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "isChangePassword": staticStatus?.TRUE,
                                    "message": staticMessage?.OLD_PASSWORD_AND_NEW_PASSWORD_ARE_SAME
                                });
                        }
                    }
                    if (newPassword !== confirmPassword) {
                        return res.status(staticStatusCode?.badRequest)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isChangePassword": staticStatus?.TRUE,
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
                                    "isChangePassword": staticStatus?.TRUE,
                                    "message": staticMessage?.PASSWORD_UPDATE,
                                });
                        } else {
                            return res.status(staticStatusCode?.ok)
                                .json({
                                    "status": staticStatus?.FALSE,
                                    "isChangePassword": staticStatus?.TRUE,
                                    "message": staticMessage?.PASSWORD_NOT_UPDATE,
                                });
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.log(error)
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isChangePassword": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For admin & user
const refreshLogin = async (req, res) => {
    try {
        const token = req?.body?.token;
        const checkToken = jwt.verify(token, envRefreshToken);
        if (!checkToken) {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "isRefreshLogin": staticStatus?.TRUE,
                    "message": staticMessage?.SESSION_EXPIRED
                });
        } else {
            const tokenDetails = await UserToken.findOne({ "where": { "refreshToken": token } });
            if (!tokenDetails) {
                return res.status(staticStatusCode?.unauthorized)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isRefreshLogin": staticStatus?.TRUE,
                        "message": staticMessage?.SESSION_EXPIRED
                    });
            } else {
                const findUser = await User.findOne({
                    "where": { "id": tokenDetails?.id },
                    "attributes": { "exclude": ["password"] }
                });
                if (!findUser) {
                    return res.status(staticStatusCode?.unauthorized)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isRefreshLogin": staticStatus?.TRUE,
                            "message": staticMessage?.SESSION_EXPIRED
                        });
                } else {

                    const findEmailData = await isExistEmail(findUser?.email);
                    if (findEmailData?.isActive === staticStatus?.FALSE) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isLogin": staticStatus?.TRUE,
                                "message": staticMessage?.USER_NOT_ACTIVE,
                                "data": {
                                    "message": staticMessage?.USER_NOT_FOUND
                                }
                            });
                    }
                    const payload = {
                        "id": findEmailData?.id,
                        "name": findEmailData?.name,
                        "email": findEmailData?.email,
                        "userType": findEmailData?.userType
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
                                "isRefreshLogin": staticStatus?.TRUE,
                                "message": staticMessage?.LOGIN_SUCCESS,
                                "data": latestUserData
                            });
                    } else {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isRefreshLogin": staticStatus?.TRUE,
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
                "isRefreshLogin": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

//For admin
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

//For admin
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

            if (filter === "true") {
                whereUser.useSubscription = 1;
            }
            else if (filter === "false") {
                whereUser.useSubscription = 0;
            }
            else if (filter === "all") {
                whereUser
            }

            const users = await User.findAll({
                "where": whereUser,
                "attributes": { "exclude": ["password"] },
                "include": [
                    {
                        "model": UserSubscription,
                        "as": "UserSubscription",
                        "required": false, // IMPORTANT for all/true/false
                        "where": {
                            "status": staticFrequency?.ACTIVE
                        },
                        "attributes": ["id", "subscriptionId", "activeDate", "expireDate", "durationInDays", "status"]
                    }
                ],
                "order": [["createdAt", "DESC"]]
            });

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
                const subscription = user.UserSubscription?.[0];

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

//For admin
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
                            "as": "Subscription",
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
                const subjectChapterRows = await UserSubject.findAll({
                    "where": { "userId": userId },
                    "attributes": ["id", "subject", "subjectImage", "chapterName"],
                    "order": [["subject", "ASC"], ["createdAt", "DESC"]],
                    "offset": parseInt(offset),
                    "limit": parseInt(limit)
                });

                // Group by subject
                const grouped = {};

                subjectChapterRows.forEach(row => {
                    const { subject, chapterName, id } = row;

                    if (!grouped[subject]) {
                        grouped[subject] = [];
                    }

                    grouped[subject].push({ id, "chapter": chapterName });
                });

                // Format output
                const result = Object.entries(grouped).map(([subject, chapters]) => ({
                    subject,
                    "chapterName": chapters
                }));
                if (result?.length > 0) {
                    return res.status(staticStatusCode?.ok).json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.SUBJECTS_FOUND,
                        "page": page ? parseInt(page) : null,
                        "totalRows": result?.length,
                        "rows": result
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
                    "include": [
                        {
                            "model": ChatData,
                            "as": "ChatData",
                            "attributes": ["id", "userId", "chatId", "question", "answer", "file", "createdAt"],
                            "separate": true,
                            "order": [["createdAt", "DESC"]] // Optional: sort by newest
                        }
                    ],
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

//For admin & user
const deleteUser = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            if (req?.user?.userType === staticUser?.ADMIN) {
                const { id, ids } = req?.body;
                let deleteCount = 0;

                if (id || (Array.isArray(ids) && ids.length > 0)) {

                    const user = await User.findOne({ where: { id: id || ids[0] } }); // Simplified check
                    if (!user) {
                        return res.status(staticStatusCode.ok).json({
                            status: staticStatus.FALSE,
                            message: staticMessage.USER_NOT_FOUND,
                        });
                    }

                    [deleteCount] = await User.update(
                        {
                            isDeleted: staticStatus.TRUE,
                            updatedAt: moment().format("YYYY-MM-DD HH:mm:ss"),
                        },
                        {
                            where: {
                                id: id ? id : ids,
                            },
                        }
                    );

                    if (deleteCount > 0) {
                        return res.status(staticStatusCode.ok).json({
                            status: staticStatus.TRUE,
                            message: `${deleteCount} ${staticMessage.DELETE_SUCCESS}`,
                        });
                    } else {
                        return res.status(staticStatusCode.ok).json({
                            status: staticStatus.FALSE,
                            message: staticMessage.DELETE_NOT_SUCCESS,
                        });
                    }
                } else {
                    return res.status(staticStatusCode.badRequest).json({
                        status: staticStatus.FALSE,
                        message: staticMessage.PROVIDE_USER_ID_OR_IDS,
                    });
                }
            } else {
                const id = req?.user?.id;

                const user = await User.findOne({ where: { id } });
                if (!user) {
                    return res.status(staticStatusCode.ok).json({
                        status: staticStatus.FALSE,
                        message: staticMessage.USER_NOT_FOUND,
                    });
                }

                const [deleted] = await User.update(
                    {
                        isDeleted: staticStatus.TRUE,
                        updatedAt: moment().format("YYYY-MM-DD HH:mm:ss"),
                    },
                    { where: { id } }
                );

                if (deleted > 0) {
                    return res.status(staticStatusCode.ok).json({
                        status: staticStatus.TRUE,
                        message: staticMessage.DELETE_SUCCESS,
                    });
                } else {
                    return res.status(staticStatusCode.ok).json({
                        status: staticStatus.FALSE,
                        message: staticMessage.DELETE_NOT_SUCCESS,
                    });
                }
            }
        } else {
            return res.status(staticStatusCode.unauthorized).json({
                status: staticStatus.FALSE,
                message: staticMessage.UNAUTHORIZED,
            });
        }
    } catch (error) {
        return res.status(staticStatusCode.InternalServerError).json({
            status: staticStatus.FALSE,
            message: `${error}`,
        });
    }
};

const updateProfilePic = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const id = req?.user?.id;
            const user = await User.findOne({ "where": { "id": id } });
            if (!user) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "isUpdate": staticStatus?.TRUE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                if (req.file) {
                    const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
                    const attachedFileParts = attachedFileUrl.split("/");
                    const attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;
                    const updateResult = await User.update(
                        {
                            "profilePic": attachedFileModifiedPath,
                            "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                        },
                        { "where": { "id": req?.user?.id } }
                    );

                    if (updateResult[0] > 0) {
                        const updatedUser = await User.findOne({ where: { id: req?.user?.id } });
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.TRUE,
                                "isUpdate": staticStatus?.TRUE,
                                "message": staticMessage?.UPDATE_SUCCESS,
                                "data": {
                                    "profilePic": updatedUser?.profilePic
                                }
                            });
                    } else {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "isUpdate": staticStatus?.TRUE,
                                "message": staticMessage?.UPDATE_NOT_SUCCESS
                            });
                    }
                } else {
                    return res.status(staticStatusCode?.badRequest)
                        .json({
                            "status": staticStatus?.FALSE,
                            "isUpdate": staticStatus?.TRUE,
                            "message": staticMessage?.PROVIDE_IMAGES
                        });
                }
            }
        } else {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "isUpdate": staticStatus?.TRUE,
                    "message": staticMessage?.UNAUTHORIZED
                });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "isUpdate": staticStatus?.TRUE,
                "message": `${error}`
            });
    }
};

const countUsersByDate = async (req, res) => {
    try {
        const filterType = req?.query?.filter || "daily";
        let startDate, endDate, dateFormat, loopFormat, loopUnit;

        if (filterType === "daily") {
            startDate = moment().startOf("day");
            endDate = moment().endOf("day");
            dateFormat = "%d-%m-%Y";
            loopFormat = "DD-MM-YYYY";
            loopUnit = "day";
        } else if (filterType === "monthly") {
            startDate = moment().startOf("month");
            endDate = moment(); // Only until current date, not full month
            dateFormat = "%d-%m-%Y";
            loopFormat = "DD-MM-YYYY";
            loopUnit = "day";
        } else if (filterType === "yearly") {
            startDate = moment().startOf("year");
            endDate = moment(); // Only until current month
            dateFormat = "%m-%Y";
            loopFormat = "MM-YYYY";
            loopUnit = "month";
        } else {
            return res.status(staticStatusCode?.badRequest).json({
                status: staticStatus?.FALSE,
                message: "Invalid filter. Use 'daily', 'monthly', or 'yearly'."
            });
        }

        const users = await User.findAll({
            attributes: [
                [fn("DATE_FORMAT", col("createdAt"), dateFormat), "date"],
                [fn("COUNT", col("id")), "users"]
            ],
            where: {
                "userType": staticUser?.USER,
                "isActive": staticStatus?.TRUE,
                "verifyOtp": staticStatus?.TRUE,
                "createdAt": {
                    [Op.between]: [startDate.toDate(), endDate.toDate()]
                }
            },
            group: [literal(`DATE_FORMAT(createdAt, '${dateFormat}')`)],
            order: [literal(`DATE_FORMAT(createdAt, '${dateFormat}')`)]
        });

        const userMap = {};
        users.forEach(u => {
            userMap[u.get("date")] = parseInt(u.get("users"));
        });

        const result = [];
        const current = startDate.clone();
        while (current.isSameOrBefore(endDate, loopUnit)) {
            const formatted = current.format(loopFormat);
            result.push({
                date: formatted,
                users: userMap[formatted] || 0
            });
            current.add(1, loopUnit);
        }

        return res.status(staticStatusCode?.ok).json({
            status: staticStatus?.TRUE,
            message: `User count for ${filterType}`,
            count: result
        });

    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: error?.message || "Something went wrong"
        });
    }
};

const countApi = async (req, res) => {
    try {
        const countPrompts = await ChatData.count({});
        const countUsers = await User.count({
            "where": {
                "userType": staticUser?.USER,
                "isActive": staticStatus?.TRUE,
            }
        });
        const countSubscribedUsers = await User.count({
            "where": {
                "userType": staticUser?.USER,
                "isActive": staticStatus?.TRUE,
                "useSubscription": staticStatus?.TRUE,
            }
        });
        return res.status(staticStatusCode?.ok)
            .json({
                "status": staticStatus?.TRUE,
                "message": "Count data are found.",
                "count": {
                    "countUsers": countUsers,
                    "countSubscribedUsers": countSubscribedUsers,
                    "countPrompts": countPrompts
                }
            });
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": error?.message || "Something went wrong"
            });
    }
};

const getProfileCompletion = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            let id = "";
            if (req?.user?.userType === staticUser?.ADMIN) {
                id = req?.query?.id;
            } else {
                id = req?.user?.id;
            }
            const user = await User.findOne({ "where": { "id": id } });
            if (!user) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_FOUND
                    });
            } else {
                const totalFields = 8;
                let filledFields = 0;

                if (user?.name) filledFields++;
                if (user?.email) filledFields++;
                if (user?.contactNumber) filledFields++;
                if (user?.profilePic) filledFields++;
                if (user?.address) filledFields++;
                if (user?.state) filledFields++;
                if (user?.grade) filledFields++;
                if (user?.verifyOtp === true) filledFields++;

                const percentage = Math.round((filledFields / totalFields) * 100);
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": `${staticMessage?.YOUR_PROFILE_IS_COMPLETE} ${percentage}%`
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


module.exports = {
    isExistName,
    registration,
    adminLogin,
    userLogin,
    getAll,
    getUserDetails,
    get,
    update,
    updatePassword,
    forgetPassword,
    resendOtp,
    resendLoginOtp,
    forgetUserPassword,
    resendForgetPasswordOtp,
    matchOtp,
    matchLoginOtp,
    changePassword,
    refreshLogin,
    updateActiveStatus,
    downloadUserDetails,
    getDetails,
    deleteUser,
    updateProfilePic,
    countUsersByDate,
    countApi,
    getProfileCompletion
};