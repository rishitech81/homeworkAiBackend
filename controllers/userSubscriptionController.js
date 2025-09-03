const { Op } = require("sequelize");
const moment = require("moment");
const crypto = require("crypto");

const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");
const staticFrequency = require("../static/frequency");

const { Subscription, UserSubscription, User } = require("../models/indexModel");

const { validateUserSubscription } = require("../middleware/validation");

const create = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const id = crypto.randomBytes(6).toString("hex");

            // Find the subscription the user is trying to purchase
            const existSubscription = await Subscription.findOne({
                "where": { "id": req?.body?.subscriptionId }
            });

            if (!existSubscription) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SUBSCRIPTION_NOT_EXIST
                    });
            }

            // Step 1: Check if user has an existing subscription
            const lastSubscription = await UserSubscription.findOne({
                "where": { "userId": req?.user?.id },
                "order": [["expireDate", "DESC"]]
            });

            // Step 2: Determine active date
            let activeDate;
            let subscriptionStatus;
            if (lastSubscription) {
                // Use previous subscription expire date
                activeDate = moment(lastSubscription?.expireDate, "YYYY-MM-DD HH:mm:ss");
                subscriptionStatus = staticFrequency?.UPCOMING;
            } else {
                // First time subscribing
                activeDate = moment();
                subscriptionStatus = staticFrequency?.ACTIVE;
            }

            // Step 3: Calculate expireDate & duration
            let durationInDays;
            let expireDate;

            if (existSubscription?.frequency === staticFrequency?.MONTHLY) {
                expireDate = moment(activeDate).add(1, "months");
                durationInDays = 30;
            } else if (existSubscription?.frequency === staticFrequency?.QUARTERLY) {
                expireDate = moment(activeDate).add(3, "months");
                durationInDays = 90;
            } else if (existSubscription?.frequency === staticFrequency?.HALF_YEARLY) {
                expireDate = moment(activeDate).add(6, "months");
                durationInDays = 180;
            } else if (existSubscription?.frequency === staticFrequency?.YEARLY) {
                expireDate = moment(activeDate).add(1, "years");
                durationInDays = 365;
            } else {
                return res.status(staticStatusCode?.InternalServerError)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SOMETHING_WENT_WRONG
                    });
            }

            // Step 4: Prepare new subscription data
            const addData = {
                "id": id,
                "userId": req?.user?.id,
                "subscriptionId": existSubscription?.id,
                "type": existSubscription?.type,
                "activeDate": activeDate.format("YYYY-MM-DD HH:mm:ss"),
                "expireDate": expireDate.format("YYYY-MM-DD HH:mm:ss"),
                "durationInDays": durationInDays,
                "status": subscriptionStatus,
                "tokensBalance": existSubscription?.tokensBalance || 0,
                "storage": existSubscription?.storage || null,
                "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
            };

            // Step 5: Validate input
            const validation = await validateUserSubscription(addData);
            if (validation?.status === staticStatus?.FALSE) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": validation?.message
                    });
            }

            // Step 6: Save new subscription
            const addSubscription = await UserSubscription.create(addData);

            // Step 7: Update useSubscription flag in User table
            const updateUserData = await User.update(
                {
                    "useSubscription": staticStatus?.TRUE,
                    "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                },
                { "where": { "id": req?.user?.id } }
            );

            // Step 8: Final response
            if (addSubscription && Object.keys(addSubscription).length > 0 && updateUserData[0] >= 0) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.SUBSCRIPTION_PURCHASE
                    });
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SUBSCRIPTION_NOT_PURCHASE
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

const getPurchaseSubscription = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            let userId = req?.user?.id;
            let type = req?.query?.type;
            if (type) {
                let page = req?.query?.page;
                let limit = req?.query?.limit;
                const offset = (page - 1) * limit;
                let userSubscriptionData = await UserSubscription.findAndCountAll({
                    "where": { "userId": userId, "status": type === staticFrequency?.UPCOMING ? staticFrequency?.UPCOMING : staticFrequency?.EXPIRE },
                    "include": [
                        {
                            "model": Subscription,
                            "as": "Subscription",
                            "attributes": ["id", "title", "description", "price", "frequency", "currency", "features", "tokensBalance", "storage", "type"]
                        }
                    ],
                    "offset": parseInt(offset),
                    "limit": parseInt(limit),
                    "order": [["activeDate", "ASC"]]
                });
                if (userSubscriptionData?.count < 0) {
                    return res.status(staticStatusCode?.ok).json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_PURCHASE_SUBSCRIPTION
                    });
                } else {
                    return res.status(staticStatusCode?.ok).json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.USER_PURCHASE_SUBSCRIPTION,
                        "page": parseInt(page),
                        "totalRows": userSubscriptionData?.count,
                        "rows": userSubscriptionData?.rows
                    });
                }
            } else {
                let userSubscriptionData = await UserSubscription.findOne({
                    "where": { "userId": userId, "status": staticFrequency?.ACTIVE },
                    "include": [
                        {
                            "model": Subscription,
                            "as": "Subscription",
                            "attributes": ["id", "title", "description", "price", "frequency", "currency", "features", "tokensBalance", "storage", "type"]
                        }
                    ]
                });
                if (userSubscriptionData?.count < 0) {
                    return res.status(staticStatusCode?.ok).json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.USER_NOT_PURCHASE_SUBSCRIPTION
                    });
                } else {
                    return res.status(staticStatusCode?.ok).json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.USER_PURCHASE_SUBSCRIPTION,
                        "data": userSubscriptionData
                    });
                }
            }
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                "status": staticStatus?.FALSE,
                "message": staticMessage?.UNAUTHORIZED
            });
        }
    } catch (error) {
        console.log(error)
        return res.status(staticStatusCode?.InternalServerError).json({
            "status": staticStatus?.FALSE,
            "message": `${error}`
        });
    }
};

const getCoins = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            let userId = req?.user?.id;
            let userSubscriptionData = await UserSubscription.findOne({
                "where": { "userId": userId, "status": staticFrequency?.ACTIVE }
            });
            if (userSubscriptionData) {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.TRUE,
                    "data": {"coins":userSubscriptionData?.tokensBalance}
                });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.FALSE,
                    "data": {"coins":staticStatus?.ZERO}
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
module.exports = {
    create,
    getPurchaseSubscription,
    getCoins
};
