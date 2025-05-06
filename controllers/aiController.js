const { Op, where } = require("sequelize");
const sequelize = require("../config/database");
const moment = require("moment");
const crypto = require("crypto");
const OpenAI = require("openai");

const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");

const { User, ChatHistory } = require("../models/indexModel");

const env = require("dotenv");
env.config();

const openai = new OpenAI({
    "apiKey": process.env.OPENAI_API_KEY,
});

const generate = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const question = req?.body?.question;
            const userId = req?.user?.id;

            const completion = await openai.chat.completions.create({
                "model": "gpt-4",
                "messages": [{ "role": "user", "content": question }],
            });

            // Parse AI response
            const aiContent = completion.choices[0].message.content;

            // Save to database
            const createChatHistory = await ChatHistory.create({
                "id": crypto.randomBytes(6).toString("hex"),
                "userId": userId,
                "chatContent": [`Question: ${question}Answer: ${aiContent}`],
                "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
            });
            if (createChatHistory && Object?.keys(createChatHistory)?.length > staticStatus?.ZERO) {
                const payload = {
                    "id": createChatHistory?.id,
                    "userId": userId,
                    "question": question,
                    "answer": aiContent
                };
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": payload
                    });
            } else {
                return res.status(staticStatusCode?.InternalServerError)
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

const saveChat = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const chatId = req?.body?.chatId;
            // Save to database
            const updateChatHistory = await ChatHistory.update({
                "subject": req?.body?.subject,
                "chapterName": req?.body?.chapterName,
                "title": req?.body?.title,
                "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
            }, { "where": { "id": chatId } });
            if (updateChatHistory[0] > 0) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.CHAT_SAVE
                    });
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.CHAT_NOT_SAVE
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

const continueChat = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const chatId = req?.body?.chatId;
            const question = req?.body?.question;

            const completion = await openai.chat.completions.create({
                "model": "gpt-4",
                "messages": [{ "role": "user", "content": question }],
            });

            // Parse AI response
            const aiContent = completion.choices[0].message.content;

            // Update to database
            const chat = await ChatHistory.findByPk(chatId);
            if (!chat) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.CHAT_NOT_FOUND
                    });
            } else {
                const existingMessages = chat.chatContent || [];
                existingMessages.push(`Question: ${question}Answer: ${aiContent}`);

                const updateChatHistory = await chat.update({
                    "chatContent": existingMessages,
                    "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                },
                    { "where": { "id": chatId } }
                );
                if (updateChatHistory) {
                    await chat.reload(); // Refreshes the chat instance from DB

                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": chat?.chatContent // Properly formatted string
                        });
                } else {
                    return res.status(staticStatusCode?.InternalServerError)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.SOMETHING_WENT_WRONG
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
        console.log(error)
        return res.status(staticStatusCode?.InternalServerError)
            .json({
                "status": staticStatus?.FALSE,
                "message": `${error}`
            });
    }
};

const getPromptStats = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.ADMIN) {
            const { startDate, endDate, page, limit } = req?.query;

            const whereClause = {};

            if (startDate && endDate) {
                whereClause.createdAt = {
                    [Op.between]: [
                        moment(startDate, "DD/MM/YYYY").startOf("day").toDate(),
                        moment(endDate, "DD/MM/YYYY").endOf("day").toDate()
                    ]
                };
            } else {
                whereClause
            }

            const offset = (parseInt(page) - 1) * parseInt(limit);

            const userPrompt = await ChatHistory.findAll({
                "where": whereClause,
                "attributes": [
                    "userId",
                    [sequelize.fn("COUNT", sequelize.col("ChatHistory.id")), "promptCount"],
                    [sequelize.fn("MAX", sequelize.col("ChatHistory.createdAt")), "lastPromptAt"]
                ],
                "include": [
                    {
                        "model": User,
                        "as": "user",
                        "attributes": ["name", "email"]
                    }
                ],
                "group": ["ChatHistory.userId", "user.id", "user.name", "user.email"],
                "order": [[sequelize.fn("MAX", sequelize.col("ChatHistory.createdAt")), "DESC"]],
                "limit": parseInt(limit),
                "offset": offset,
                "raw": true,
                "nest": true
            });

            const totalUsers = await ChatHistory.count({
                "distinct": true,
                "col": "userId",
                "where": whereClause
            });
            if (userPrompt && userPrompt.length > staticStatus?.ZERO) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.TRUE,
                        "message": staticMessage?.PROMPTS_ARE_FOUND,
                        "page": parseInt(page),
                        "totalRows": totalUsers,
                        "rows": userPrompt
                    });
            } else {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.PROMPTS_ARE_NOT_FOUND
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
    generate,
    saveChat,
    continueChat,
    getPromptStats
};