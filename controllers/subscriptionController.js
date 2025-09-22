const { Op } = require("sequelize");
const moment = require("moment");
const crypto = require("crypto");

const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticFrequency = require("../static/frequency");
const staticUser = require("../static/user");

const { Subscription, UserSubscription } = require("../models/indexModel");

const { validateSubscription } = require("../middleware/validation");

const create = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const subscriptionId = crypto.randomBytes(6).toString("hex");
            // const discountedPrice = Math.round(req.body.actualPrice - (req.body.actualPrice * (req.body.discountPercentage / 100)));

            const subscriptionData = {
                "id": subscriptionId,
                "title": req?.body?.title,
                "description": req?.body?.description,
                "price": req?.body?.price,
                "frequency": req?.body?.frequency?.toLowerCase(),
                "currency": req?.body?.currency,
                "features": req?.body?.features,
                "tokensBalance": req?.body?.tokensBalance,
                "type": req?.body?.type?.toLowerCase(),
                "storage": req?.body?.storage,
                "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
            };

            const validation = await validateSubscription(subscriptionData);
            if (validation?.status === staticStatus?.FALSE) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": validation?.message
                    });
            } else {
                const existSubscription = await Subscription.findOne({ "where": { "title": subscriptionData?.title, "type": subscriptionData?.type } });
                if (existSubscription && Object?.keys(existSubscription)?.length > staticStatus?.ZERO) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SUBSCRIPTION_EXIST
                        });
                } else {
                    const addSubscription = await Subscription.create(subscriptionData);
                    if (addSubscription && Object?.keys(addSubscription)?.length > staticStatus?.ZERO) {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.TRUE,
                                "message": staticMessage?.SUBSCRIPTION_ADD
                            });
                    } else {
                        return res.status(staticStatusCode?.ok)
                            .json({
                                "status": staticStatus?.FALSE,
                                "message": staticMessage?.SUBSCRIPTION_NOT_ADD
                            });
                    }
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
        if (!req?.user || !(req.user.userType === staticUser.ADMIN || req.user.userType === staticUser.USER)) {
            return res.status(staticStatusCode.unauthorized).json({
                status: staticStatus.FALSE,
                message: staticMessage.UNAUTHORIZED
            });
        }

        const { page = 1, limit = 10, search, filter } = req.query;
        const offset = (page - 1) * limit;

        const whereSubscription = {};

        if (search) {
            whereSubscription[Op.or] = [
                { title: { [Op.like]: `%${search}%` } },
                { price: { [Op.like]: `%${search}%` } },
                { type: { [Op.like]: `%${search}%` } },
                { frequency: { [Op.like]: `%${search}%` } },
                { tokensBalance: { [Op.like]: `%${search}%` } },
                { storage: { [Op.like]: `%${search}%` } }
            ];
        }

        if (req.user.userType === staticUser.ADMIN) {
            if (filter === "true" || filter === "false") {
                whereSubscription.isActive = filter === "true";
            }
        } else {
            // For USERS, always filter active subscriptions
            whereSubscription.isActive = true;
        }

        const subscriptionData = await Subscription.findAndCountAll({
            where: whereSubscription,
            offset: parseInt(offset),
            limit: parseInt(limit),
            order: [["createdAt", "DESC"]]
        });

        let activeUserSubscriptionId = null;
        if (req.user.userType === staticUser.USER) {
            // Fetch user's active subscription
            const activeUserSubscription = await UserSubscription.findOne({
                where: {
                    userId: req.user.id,
                    status: staticFrequency.ACTIVE,
                    expire: false
                }
            });
            if (activeUserSubscription) activeUserSubscriptionId = activeUserSubscription.subscriptionId;
        }

        // Add extra field to indicate active subscription for this user
        const rowsWithActiveFlag = subscriptionData.rows.map(sub => {
            return {
                ...sub.dataValues,
                isActiveForThisUser: activeUserSubscriptionId === sub.id
            };
        });

        if (subscriptionData?.count > 0) {
            return res.status(staticStatusCode.ok).json({
                status: staticStatus.TRUE,
                message: staticMessage.SUBSCRIPTIONS_FOUND,
                page: parseInt(page),
                totalRows: subscriptionData?.count,
                rows: rowsWithActiveFlag
            });
        } else {
            return res.status(staticStatusCode.ok).json({
                status: staticStatus.FALSE,
                message: staticMessage.SUBSCRIPTIONS_NOT_FOUND,
                rows: rowsWithActiveFlag
            });
        }

    } catch (error) {
        console.error(error);
        return res.status(staticStatusCode.InternalServerError).json({
            status: staticStatus.FALSE,
            message: `${error}`
        });
    }
};

const get = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const id = req.params?.id;

            const subscriptionData = await Subscription.findOne({ "where": { "id": id } });
            if (subscriptionData && Object?.keys(subscriptionData)?.length > staticStatus?.ZERO) {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.SUBSCRIPTION_FOUND,
                    "data": subscriptionData
                });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.SUBSCRIPTION_NOT_FOUND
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

const update = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const updateData = {
                "id": req?.body?.id,
                "title": req?.body?.title,
                "description": req?.body?.description,
                "price": req?.body?.price,
                "frequency": req?.body?.frequency?.toLowerCase(),
                "currency": req?.body?.currency,
                "features": req?.body?.features,
                "isActive": req?.body?.isActive,
                "tokensBalance": req?.body?.tokensBalance,
                "storage": req?.body?.storage,
                "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
            };

            const existing = await Subscription.findOne({ "where": { "id": updateData?.id } });
            if (!existing) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SUBSCRIPTION_NOT_EXIST
                    });
            } else {
                // if ((actualPrice && discountPercentage === undefined) || (discountPercentage && actualPrice === undefined)) {
                //     return res.status(staticStatusCode?.badRequest)
                //         .json({
                //             "status": staticStatus?.FALSE,
                //             "message": staticMessage?.INVALID_DISCOUNT_DATA
                //         });
                // } else {
                //     const discountedPrice = (actualPrice && discountPercentage)
                //         ? Math.round(actualPrice - (actualPrice * (discountPercentage / 100)))
                //         : undefined;

                // const existingTitle = await Subscription.findOne({ "where": { "title": updateData?.title } });
                // if (existingTitle && Object?.keys(existingTitle)?.length > staticStatus?.ZERO) {
                //     return res.status(staticStatusCode?.badRequest)
                //         .json({
                //             "status": staticStatus?.FALSE,
                //             "message": staticMessage?.SUBSCRIPTION_EXIST
                //         });
                // } else {
                const updated = await Subscription.update(updateData, { "where": { "id": updateData?.id } });
                if (updated[0] > 0) {
                    const result = await Subscription.findOne({ "where": { "id": updateData?.id } });

                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.SUBSCRIPTION_UPDATE,
                            "data": result
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SUBSCRIPTION_NOT_UPDATE
                        });
                }
            }
            // }
            // }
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

const drop = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const id = req?.params?.id;
            const updateData = {
                "isActive": staticStatus?.FALSE,
                "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
            };
            const existing = await Subscription.findOne({ "where": { "id": id } });
            if (!existing) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SUBSCRIPTION_NOT_EXIST
                    });
            } else {
                const updated = await Subscription.update(updateData, { "where": { "id": id } });
                if (updated[0] > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.SUBSCRIPTION_DELETE
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SUBSCRIPTION_NOT_DELETE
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

module.exports = {
    create,
    getAll,
    get,
    update,
    drop
};
