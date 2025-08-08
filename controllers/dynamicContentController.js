const { Op, Sequelize } = require("sequelize");
const moment = require("moment");
const crypto = require("crypto");
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const env = require("dotenv");
env.config();
const envImageUrl = process.env.DEV_MODE === "true" ? process.env.DEV_IMAGE_URL : process.env.PROD_IMAGE_URL;
const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");

const { DynamicContent } = require("../models/indexModel");


const create = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            let contentId = crypto.randomBytes(6).toString("hex");
            let contentData = {
                "id": contentId,
                "type": req?.body?.type?.toLowerCase(),
                "title": req?.body?.title,
                "description": req?.body?.description,
                "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
            };
            const files = req.files;
            if (files) {
                if (files.lightImage) {
                    const image = `${files.lightImage[0].destination}/${files.lightImage[0].filename}`;
                    const imageParts = image.split('/');
                    const imageModifiedPath = `${envImageUrl}${imageParts.slice(1).join('/')}`;
                    contentData.lightImage = imageModifiedPath;
                }

                if (files.darkImage) {
                    const image = `${files.darkImage[0].destination}/${files.darkImage[0].filename}`;
                    const imageParts = image.split('/');
                    const imageModifiedPath = `${envImageUrl}${imageParts.slice(1).join('/')}`;
                    contentData.darkImage = imageModifiedPath;
                }
            }
            const addContent = await DynamicContent.create(contentData);
            if (addContent && Object?.keys(addContent)?.length > staticStatus?.ZERO) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.DYNAMIC_CONTENT_ADD
                    });
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.DYNAMIC_CONTENT_NOT_ADD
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

const getAll = async (req, res) => {
    try {
        // if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const type = req?.query?.type;
            let whereClause = {};
            if (type) {
                whereClause = { "type": type }
            } else {
                whereClause
            }
            const contentData = await DynamicContent.findAll({
                "where": whereClause,
                "order": [["createdAt", "DESC"]]
            });

            if (contentData?.length > 0) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.DYNAMIC_CONTENTS_ARE_FOUND,
                        "data": contentData
                    });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.DYNAMIC_CONTENTS_ARE_NOT_FOUND
                });
            }
        // } else {
        //     return res.status(staticStatusCode?.unauthorized).json({
        //         "status": staticStatus?.FALSE,
        //         "message": staticMessage?.UNAUTHORIZED
        //     });
        // }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            "status": staticStatus?.FALSE,
            "message": `${error}`
        });
    }
};

const getDynamicContent = async (req, res) => {
    try {
        // if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const id = req?.params?.id;

            const dynamicContentData = await DynamicContent.findOne({
                "where": { "id": id }
            });
            if (dynamicContentData) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.DYNAMIC_CONTENT_FOUND,
                        "data": dynamicContentData
                    });
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.DYNAMIC_CONTENT_NOT_FOUND
                    });
            }
        // } else {
        //     return res.status(staticStatusCode?.unauthorized)
        //         .json({
        //             "status": staticStatus?.FALSE,
        //             "message": staticMessage?.UNAUTHORIZED
        //         });
        // }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                status: staticStatus?.FALSE,
                message: `${error}`
            });
    }
};

const updateDynamicContent = async (req, res) => {
    try {
        if (!req?.user || req?.user?.userType !== staticUser?.ADMIN) {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED,
                });
        }
        const id = req?.params?.id;
        let contentData = {
            "type": req?.body?.type?.toLowerCase(),
            "title": req?.body?.title,
            "description": req?.body?.description,
            "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
        };

        const files = req.files;
        if (files) {
            if (files.lightImage) {
                const image = `${files.lightImage[0].destination}/${files.lightImage[0].filename}`;
                const imageParts = image.split('/');
                const imageModifiedPath = `${envImageUrl}${imageParts.slice(1).join('/')}`;
                contentData.lightImage = imageModifiedPath;
            }

            if (files.darkImage) {
                const image = `${files.darkImage[0].destination}/${files.darkImage[0].filename}`;
                const imageParts = image.split('/');
                const imageModifiedPath = `${envImageUrl}${imageParts.slice(1).join('/')}`;
                contentData.darkImage = imageModifiedPath;
            }
        }
        const dynamicContentData = await DynamicContent.findOne({ "where": { id } });
        if (!dynamicContentData) {
            return res.status(404)
                .json({
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.DYNAMIC_CONTENT_NOT_FOUND
                });
        }

        let updated = await DynamicContent.update(
            contentData
            ,
            { "where": { id } }
        );
        if (updated[0] > 0) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.TRUE,
                    "message": staticMessage?.DYNAMIC_CONTENT_UPDATE
                });
        } else {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.DYNAMIC_CONTENT_NOT_UPDATE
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

const deleteDynamicContent = async (req, res) => {
    try {
        if (!req?.user || req?.user?.userType !== staticUser?.ADMIN) {
            return res.status(staticStatusCode?.unauthorized)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.UNAUTHORIZED,
                });
        }
        const { id, ids } = req?.body;
        let deleteCount = 0;
        if (id) {
            // Single delete
            deleteCount = await DynamicContent.destroy({
                "where": { id }
            });
        } else if (Array.isArray(ids) && ids?.length > 0) {
            // Multiple delete
            deleteCount = await DynamicContent.destroy({
                "where": { "id": ids }
            });
        } else {
            return res.status(staticStatusCode?.badRequest)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.PROVIDE_CONTENT_ID_OR_IDS
                });
        }
        if (deleteCount === 0) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.DYNAMIC_CONTENT_NOT_DELETE
                });
        } else {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.TRUE,
                    "message": `${deleteCount} ${staticMessage?.DYNAMIC_CONTENT_DELETE}`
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
    getDynamicContent,
    updateDynamicContent,
    deleteDynamicContent
};