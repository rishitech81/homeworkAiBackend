const { Op } = require("sequelize");
const moment = require("moment");
const crypto = require("crypto");

const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");

const { Subject, UserSubject } = require("../models/indexModel");

const create = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const subjectId = crypto.randomBytes(6).toString("hex");
            const subjectData = {
                "id": subjectId,
                "subject": req?.body?.subject?.toLowerCase(),
                "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
            };
            const existSubject = await Subject.findOne({ "where": { "subject": subjectData?.subject } });
            if (existSubject && Object?.keys(existSubject)?.length > staticStatus?.ZERO) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SUBJECT_EXIST
                    });
            } else {
                const addSubject = await Subject.create(subjectData);
                if (addSubject && Object?.keys(addSubject)?.length > staticStatus?.ZERO) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.SUBJECT_ADD
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SUBJECT_NOT_ADD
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
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const { page, limit, search } = req.query;
            const offset = (page - 1) * limit;

            const whereSubject = {};

            if (search) {
                whereSubject[Op.or] = [
                    { "subject": { [Op.like]: `%${search}%` } }
                ];
            }

            const subjectData = await Subject.findAndCountAll({
                "where": whereSubject,
                "offset": parseInt(offset),
                "limit": parseInt(limit),
                "order": [["createdAt", "DESC"]]
            });

            if (subjectData?.count > 0) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.SUBJECTS_FOUND,
                        "page": parseInt(page),
                        "totalRows": subjectData?.count,
                        "rows": subjectData?.rows
                    });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.SUBJECTS_NOT_FOUND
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
                "subject": req?.body?.subject?.toLowerCase(),
                "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
            };
            const existing = await Subject.findOne({ "where": { "id": updateData?.id } });
            if (!existing) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SUBJECT_NOT_EXIST
                    });
            } else {
                const updated = await Subject.update(updateData, { "where": { "id": updateData?.id } });
                if (updated[0] > 0) {
                    const result = await Subject.findOne({ "where": { "id": updateData?.id } });
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.SUBJECT_UPDATE,
                            "data": result
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SUBJECT_NOT_UPDATE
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

// const drop = async (req, res) => {
//     try {
//         if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
//             const updateData = {
//                 "id": req?.body?.id,
//                 "subject": staticStatus?.FALSE
//             };
//             const existing = await Subscription.findOne({ "where": { "id": updateData?.id } });
//             if (!existing) {
//                 return res.status(staticStatusCode?.badRequest)
//                     .json({
//                         "status": staticStatus?.FALSE,
//                         "message": staticMessage?.SUBSCRIPTION_NOT_EXIST
//                     });
//             } else {
//                 const updated = await Subscription.update(updateData, { "where": { "id": updateData?.id } });
//                 if (updated[0] > 0) {
//                     return res.status(staticStatusCode?.ok)
//                         .json({
//                             "status": staticStatus?.TRUE,
//                             "message": staticMessage?.SUBSCRIPTION_DELETE
//                         });
//                 } else {
//                     return res.status(staticStatusCode?.ok)
//                         .json({
//                             "status": staticStatus?.FALSE,
//                             "message": staticMessage?.SUBSCRIPTION_NOT_DELETE
//                         });
//                 }
//             }
//         } else {
//             return res.status(staticStatusCode?.unauthorized)
//                 .json({
//                     "status": staticStatus?.FALSE,
//                     "message": staticMessage?.UNAUTHORIZED
//                 });
//         }
//     } catch (error) {
//         return res.status(staticStatusCode?.InternalServerError)
//             .json({
//                 "status": staticStatus?.FALSE,
//                 "message": `${error}`
//             });
//     }
// };

module.exports = {
    create,
    getAll,
    update,
    // drop
};
