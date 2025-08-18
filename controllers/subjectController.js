const { Op, Sequelize, fn, col, where } = require("sequelize");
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

const { Subject, UserSubject, SaveChat } = require("../models/indexModel");

//Access by admin
const create = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const subjectId = crypto.randomBytes(6).toString("hex");
            const subjectData = {
                "id": subjectId,
                "subject": req?.body?.subject,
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
//Access by admin and user
const getAll = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const { page, limit, search } = req.query;


            const whereSubject = {};

            if (search) {
                whereSubject[Op.or] = [
                    { "subject": { [Op.like]: `%${search}%` } }
                ];
            }

            let queryOptions = {
                where: whereSubject,
                order: [["createdAt", "DESC"]]
            };

            if (page && limit) {
                const offset = (page - 1) * limit;
                queryOptions.offset = parseInt(offset);
                queryOptions.limit = parseInt(limit);
            }

            const subjectData = await Subject.findAndCountAll(queryOptions);

            if (subjectData?.count > 0) {
                return res.status(staticStatusCode.ok)
                    .json({
                        status: staticStatus.TRUE,
                        message: staticMessage.SUBJECTS_FOUND,
                        page: page ? parseInt(page) : null,
                        totalRows: subjectData.count,
                        rows: subjectData.rows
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

const addSubject = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const subjectId = crypto.randomBytes(6).toString("hex");
            const subjectData = {
                id: subjectId,
                userId: req?.user?.id,
                subject: req?.body?.subject,
                chapterName: req?.body?.chapterName,
                subjectImage: req?.body?.subjectImage,
                createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
            };

            if (subjectData?.subjectImage) {
                try {
                    const imageResponse = await axios.get(subjectData.subjectImage, { responseType: 'stream' });

                    // Ensure directory exists
                    const dirPath = path.join(__dirname, "../images/subjectImages");
                    if (!fs.existsSync(dirPath)) {
                        fs.mkdirSync(dirPath, { recursive: true });
                    }

                    const fileName = `image_${uuidv4()}.png`;
                    const savePath = path.join(dirPath, fileName);
                    const fileStream = fs.createWriteStream(savePath);

                    await new Promise((resolve, reject) => {
                        imageResponse.data.pipe(fileStream);
                        fileStream.on("finish", resolve);
                        fileStream.on("error", reject);
                    });

                    // Server accessible URL
                    subjectData.subjectImage = `${envImageUrl}images/subjectImages/${fileName}`;
                } catch (err) {
                    console.error("Image download failed:", err.message);
                    return res.status(staticStatusCode?.ok).json({
                        status: staticStatus?.FALSE,
                        message: "Invalid subject image URL"
                    });
                }
            }

            // Case-insensitive check for existing subject + chapter
            const existChapter = await UserSubject.findOne({
                where: {
                    userId: req.user.id,
                    [Op.and]: [
                        Sequelize.where(fn("LOWER", col("subject")), req.body.subject.toLowerCase()),
                        Sequelize.where(fn("LOWER", col("chapterName")), req.body.chapterName.toLowerCase())
                    ]
                }
            });

            if (existChapter) {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: staticMessage?.CHAPTER_EXIST
                });
            }

            const addSubject = await UserSubject.create(subjectData);
            if (addSubject) {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.TRUE,
                    message: staticMessage?.SUBJECT_ADD
                });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: staticMessage?.SUBJECT_NOT_ADD
                });
            }
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED
            });
        }
    } catch (error) {
        console.error("Error in addSubject:", error);
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: error.message || "Something went wrong"
        });
    }
};

const addChapter = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const chapterData = {
                "subject": req?.body?.subject,
                "chapterName": req?.body?.chapterName
            };
            const existSubject = await UserSubject.findOne({
                where: {
                    userId: req.user.id,
                    [Op.and]: [
                        Sequelize.where(fn('LOWER', col('subject')), req.body.subject.toLowerCase())
                    ]
                }
            });
            if (!existSubject) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.SUBJECT_NOT_EXIST
                    });
            } else {
                const existChapter = await UserSubject.findOne({
                    where: {
                        userId: req.user.id,
                        [Op.and]: [
                            Sequelize.where(fn('LOWER', col('subject')), req.body.subject.toLowerCase()),
                            Sequelize.where(fn('LOWER', col('chapterName')), req.body.chapterName.toLowerCase())
                        ]
                    }
                });
                if (existChapter) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.CHAPTER_EXIST
                        });
                } else {
                    const subjectId = crypto.randomBytes(6).toString("hex");
                    const subjectData = {
                        "id": subjectId,
                        "userId": req?.user?.id,
                        "subject": existSubject?.subject,
                        "chapterName": req?.body?.chapterName,
                        "subjectImage": existSubject?.subjectImage,
                        "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    };
                    const addSubject = await UserSubject.create(subjectData);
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

const getAllSubjects = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const { page, limit } = req.query;

            // Always filter by userId and distinct subject
            const baseQuery = {
                attributes: [[Sequelize.fn("DISTINCT", Sequelize.col("subject")), "subject"]],
                where: {
                    userId: req.user.id,
                    subject: { [Op.ne]: null }
                },
                order: [["subject", "DESC"]],
                raw: true
            };

            // If pagination values are provided
            if (page && limit) {
                baseQuery.offset = (parseInt(page) - 1) * parseInt(limit);
                baseQuery.limit = parseInt(limit);
            }

            const subjects = await UserSubject.findAll(baseQuery);

            return res.status(staticStatusCode?.ok).json({
                status: staticStatus?.TRUE,
                message: staticMessage?.SUBJECTS_FOUND,
                page: page ? parseInt(page) : null,
                totalRows: subjects.length,
                rows: subjects,
            });
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED,
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`,
        });
    }
};

const getAllChaptersBySubject = async (req, res) => {
    try {
        if (!req?.user || req?.user?.userType !== staticUser?.USER) {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED,
            });
        }

        const { subject, page, limit } = req?.query;

        const whereClause = {
            userId: req?.user?.id,
            chapterName: { [Op.ne]: null }
        };

        if (subject) {
            whereClause.subject = subject?.toLowerCase();
        }

        const baseQuery = {
            attributes: ["id", "subject", "chapterName"],
            where: whereClause,
            order: [["createdAt", "DESC"]],
            raw: true,
        };

        if (page && limit) {
            baseQuery.offset = (parseInt(page) - 1) * parseInt(limit);
            baseQuery.limit = parseInt(limit);
        }

        const chapters = await UserSubject.findAll(baseQuery);

        return res.status(staticStatusCode?.ok).json({
            status: staticStatus?.TRUE,
            message: staticMessage?.CHAPTERS_FOUND || "Chapters found.",
            page: page ? parseInt(page) : null,
            totalRows: chapters?.length,
            rows: chapters,
        });
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`,
        });
    }
};

const getAllSubjectList = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const { page, limit } = req.query;

            // Always filter by userId and distinct subject
            const baseQuery = {
                attributes: [
                    [Sequelize.fn("DISTINCT", Sequelize.col("subject")), "subject"],
                    [Sequelize.col("subjectImage"), "subjectImage"],
                    [Sequelize.fn("COUNT", Sequelize.col("chapterName")), "chapterCount"]
                ],
                where: {
                    userId: req.user.id,
                    subject: { [Op.ne]: null }
                },
                group: ["subject", "subjectImage"],
                order: [["subject", "DESC"]],
                raw: true
            };

            // If pagination values are provided
            if (page && limit) {
                baseQuery.offset = (parseInt(page) - 1) * parseInt(limit);
                baseQuery.limit = parseInt(limit);
            }

            const subjects = await UserSubject.findAll(baseQuery);

            return res.status(staticStatusCode?.ok).json({
                status: staticStatus?.TRUE,
                message: staticMessage?.SUBJECTS_FOUND,
                page: page ? parseInt(page) : null,
                totalRows: subjects.length,
                rows: subjects,
            });
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED,
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`,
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

const getAllNotes = async (req, res) => {
    try {
        if (!req?.user || (req?.user?.userType !== staticUser?.USER && req?.user?.userType !== staticUser?.ADMIN)) {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED,
            });
        }
        let whereClause = {};
        const { subject, chapterName, page, limit, search, startDate, endDate } = req?.query;
        if (req?.user?.userType === staticUser?.USER) {
            whereClause = {
                userId: req?.user?.id
            };

        } else {
            whereClause = {
                userId: req?.query?.userId
            };
        }
        if (search) {
            whereClause[Op.or] = [
                { notes: { [Op.like]: `%${search}%` } },
                { chatData: { [Op.like]: `%${search}%` } }
            ];
        }

        if (startDate && endDate) {
            whereClause.createdAt = {
                [Op.between]: [
                    moment(startDate, "YYYY-MM-DD").startOf("day").toDate(),
                    moment(endDate, "YYYY-MM-DD").endOf("day").toDate()
                ]
            };
        } else if (startDate) {
            whereClause.createdAt = {
                [Op.gte]: moment(startDate, "YYYY-MM-DD").startOf("day").toDate()
            };
        } else if (endDate) {
            whereClause.createdAt = {
                [Op.lte]: moment(endDate, "YYYY-MM-DD").endOf("day").toDate()
            };
        }

        const subjectWhere = {};
        if (subject) subjectWhere.subject = subject?.toLowerCase();
        if (chapterName) subjectWhere.chapterName = chapterName?.toLowerCase();

        const pagination = {};
        if (page && limit) {
            pagination.offset = (parseInt(page) - 1) * parseInt(limit);
            pagination.limit = parseInt(limit);
        }

        const notes = await SaveChat.findAll({
            where: whereClause,
            include: [
                {
                    model: UserSubject,
                    as: "subjectData",
                    where: Object.keys(subjectWhere)?.length > 0 ? subjectWhere : undefined,
                    attributes: ["id", "subject", "chapterName", "subjectImage"],
                    required: true // Important: ensures filter applies and non-matching are excluded
                }
            ],
            order: [["createdAt", "DESC"]],
            ...pagination,
            raw: true,
            nest: true
        });

        return res.status(staticStatusCode?.ok).json({
            status: staticStatus?.TRUE,
            message: staticMessage?.NOTES_ARE_FOUND,
            page: page ? parseInt(page) : null,
            totalRows: notes?.length,
            rows: notes
        });

    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

const getNote = async (req, res) => {
    try {
        if (!req?.user || req?.user?.userType !== staticUser?.USER) {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED,
            });
        }

        const { id } = req?.params;

        const whereClause = {
            id,
            userId: req?.user?.id
        };


        const notes = await SaveChat.findAll({
            where: whereClause,
            include: [
                {
                    model: UserSubject,
                    as: "subjectData",
                    attributes: ["id", "subject", "chapterName", "subjectImage"],
                    required: true
                }
            ]
        });

        return res.status(staticStatusCode?.ok).json({
            status: staticStatus?.TRUE,
            message: staticMessage?.NOTE_FOUND,
            data: notes[0]
        });

    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

const updateNote = async (req, res) => {
    try {
        if (!req?.user || req?.user?.userType !== staticUser?.USER) {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED,
            });
        }
        const { id } = req?.params;
        const { notes } = req?.body;

        const note = await SaveChat.findOne({ where: { id, userId: req?.user?.id } });
        if (!note) {
            return res.status(404).json({
                status: staticStatus?.TRUE,
                message: staticMessage?.NOTE_NOT_FOUND
            });
        }

        let updated = await SaveChat.update(
            {
                notes: notes || note?.notes,
                updatedAt: moment().format("YYYY-MM-DD HH:mm:ss")
            },
            { where: { id } }
        );
        if (updated[0] > 0) {
            return res.status(staticStatusCode?.ok).json({
                status: staticStatus?.TRUE,
                message: staticMessage?.NOTE_UPDATE
            });
        } else {
            return res.status(staticStatusCode?.ok).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.NOTE_NOT_UPDATE
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

const deleteNotes = async (req, res) => {
    try {
        const { id, ids } = req.body;

        if (!req?.user || req?.user?.userType !== staticUser?.USER) {
            return res.status(staticStatusCode.unauthorized).json({
                status: staticStatus.FALSE,
                message: staticMessage.UNAUTHORIZED,
            });
        }

        let deleteCount = 0;

        if (id) {
            // Single delete
            deleteCount = await SaveChat.destroy({
                where: { id, userId: req?.user?.id }
            });
        } else if (Array.isArray(ids) && ids?.length > 0) {
            // Multiple delete
            deleteCount = await SaveChat.destroy({
                where: { id: ids, userId: req?.user?.id }
            });
        } else {
            return res.status(staticStatusCode?.badRequest).json({
                status: staticStatus.FALSE,
                message: staticMessage?.PROVIDE_NOTE_ID_OR_IDS
            });
        }

        if (deleteCount === 0) {
            return res.status(staticStatusCode.ok).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.NOTE_NOT_DELETE
            });
        }

        return res.status(staticStatusCode.ok).json({
            status: staticStatus?.TRUE,
            message: `${deleteCount} ${staticMessage?.NOTE_DELETE}`
        });

    } catch (error) {
        return res.status(staticStatusCode.InternalServerError).json({
            status: staticStatus.FALSE,
            message: `${error}`
        });
    }
};

const updateBookMark = async (req, res) => {
    try {
        const { id, bookMark } = req?.body;

        if (!req?.user || req?.user?.userType !== staticUser?.USER) {
            return res.status(staticStatusCode.unauthorized).json({
                status: staticStatus.FALSE,
                message: staticMessage.UNAUTHORIZED,
            });
        }
        // Single delete
        let updateBookMarksData = await SaveChat.update({
            "isBookMark": bookMark,
            updatedAt: moment().format("YYYY-MM-DD HH:mm:ss")
        },
            {
                where: { id, userId: req?.user?.id }
            });


        if (updateBookMarksData[0] > 0) {
            return res.status(staticStatusCode.ok).json({
                status: staticStatus?.TRUE,
                message: staticMessage?.BOOK_MARK_UPDATE
            });
        } else {
            return res.status(staticStatusCode.ok).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.BOOK_MARK_NOT_UPDATE
            });
        }
    } catch (error) {
        return res.status(staticStatusCode.InternalServerError).json({
            status: staticStatus.FALSE,
            message: `${error}`
        });
    }
};

const getAllSubjectsAndChapters = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser.ADMIN || req?.user?.userType === staticUser.USER)) {
            const { userId, search, page, limit } = req?.query;
            const whereClause = {};

            if (req?.user?.userType === staticUser?.USER) {
                whereClause.userId = req?.user?.id;
            }

            if (req?.user?.userType === staticUser?.ADMIN) {
                whereClause.userId = userId;
            }

            if (search) {
                whereClause.subject = { [Op.like]: `%${search}%` };
            }

            const pagination = {};
            if (page && limit) {
                const offset = (parseInt(page) - 1) * parseInt(limit);
                pagination.offset = offset;
                pagination.limit = parseInt(limit);
            }

            const subjectChapterRows = await UserSubject.findAll({
                "where": whereClause,
                "attributes": ["id", "subject", "subjectImage", "chapterName"],
                "order": [["subject", "ASC"], ["createdAt", "DESC"]],
                ...pagination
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

            return res.status(staticStatusCode?.ok).json({
                "status": staticStatus?.TRUE,
                "message": staticMessage?.SUBJECTS_FOUND,
                "page": page ? parseInt(page) : null,
                "rows": result?.length,
                "data": result
            });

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
    addSubject,
    addChapter,
    getAll,
    getAllSubjects,
    getAllSubjectList,
    getAllChaptersBySubject,
    update,
    getAllNotes,
    getNote,
    updateNote,
    updateBookMark,
    deleteNotes,
    getAllSubjectsAndChapters
    // drop
};
