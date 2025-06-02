const { Op, where } = require("sequelize");
const sequelize = require("../config/database");
const crypto = require("crypto");
const path = require("path");
const pdfParse = require("pdf-parse");
const officeParser = require("officeparser");
const mammoth = require("mammoth");
const Tesseract = require("tesseract.js");
const fs = require("fs");
const moment = require("moment");
const { OpenAI } = require("openai");
const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");

const { User, ChatHistory, UserSubject, ChatData } = require("../models/indexModel");

const env = require("dotenv");
env.config();
const envImageUrl = process.env.DEV_MODE === "true" ? process.env.DEV_IMAGE_URL : process.env.PROD_IMAGE_URL;

const openai = new OpenAI({
    "apiKey": process.env.OPENAI_API_KEY,
});

const processAudio = async (filePath, type) => {
    const fileStream = fs.createReadStream(filePath);
    const result = await openai.audio.transcriptions.create({
        file: fileStream,
        model: "whisper-1",
        response_format: "json",
        language: "en"
    });
    return result?.text || "[No transcription found]";
};

const processPDF = async (filePath, question) => {
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer);
    const extractedText = pdfData.text;
    const fullPrompt = extractedText ? `${question || ""}\n\nFile content:\n${extractedText}` : question;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: fullPrompt }],
        max_tokens: 1000
    });

    return completion.choices[0].message.content;
};

const processDocx = async (filePath, question) => {
    const result = await mammoth.extractRawText({ path: filePath });
    const extractedText = result.value;
    const fullPrompt = extractedText ? `${question || ""}\n\nFile content:\n${extractedText}` : question;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: fullPrompt }],
        max_tokens: 1000
    });

    return completion.choices[0].message.content;
};

const processPPT = (filePath, question) => {
    return new Promise((resolve, reject) => {
        officeParser.parseOffice(filePath, async (data, err) => {
            if (err) return reject(err);
            const extractedText = data;
            const fullPrompt = extractedText ? `${question || ""}\n\nFile content:\n${extractedText}` : question;

            const completion = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [{ role: "user", content: fullPrompt }],
                max_tokens: 1000
            });

            resolve(completion.choices[0].message.content);
        });
    });
};

const processImage = async (filePath, ext, question) => {
    const imageBuffer = fs.readFileSync(filePath);
    const imageBase64 = imageBuffer.toString("base64");

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
            {
                role: "user",
                content: [
                    { type: "text", text: question || "Describe this image and generate a story." },
                    {
                        type: "image_url",
                        image_url: {
                            url: `data:image/${ext.slice(1)};base64,${imageBase64}`
                        }
                    }
                ]
            }
        ],
        max_tokens: 1000
    });
    return completion.choices[0].message.content;
};

const generate = async (req, res) => {
    try {
        // Authorization check
        if (!(req?.user && req?.user?.userType === staticUser?.USER)) {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED
            });
        }

        const userId = req.user.id;
        const question = req.body?.question || "";
        let answer = "";
        let attachedFileModifiedPath = null;
        let type = req.body?.type;

        // Handle file input
        if (req.file) {
            const filePath = req.file.path;
            const ext = path.extname(req.file.originalname).toLowerCase();
            const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
            const attachedFileParts = attachedFileUrl.split("/");
            attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;

            // Use helper modules
            if ([".mp3", ".wav", ".m4a", ".ogg"].includes(ext)) {
                answer = await processAudio(filePath, type);
            } else if (ext === ".pdf") {
                answer = await processPDF(filePath, question);
            } else if (ext === ".docx") {
                answer = await processDocx(filePath, question);
            } else if ([".ppt", ".pptx"].includes(ext)) {
                answer = await processPPT(filePath, question);
            } else if ([".png", ".jpg", ".jpeg"].includes(ext)) {
                answer = await processImage(filePath, ext, question, type);
            } else {
                answer = "[Unsupported file type]";
            }
            // fs.unlinkSync(filePath);
        } else {
            const fullPrompt = question;

            const completion = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [{ role: "user", content: fullPrompt }],
                max_tokens: 1000
            });

            answer = completion.choices[0].message.content;
        }
        // Create chat history
        const createChatHistory = await ChatHistory.create({
            id: crypto.randomBytes(6).toString("hex"),
            userId,
            createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
        });

        const createChatData = await ChatData.create({
            id: crypto.randomBytes(6).toString("hex"),
            userId,
            chatId: createChatHistory.id,
            question,
            answer: answer,
            file: attachedFileModifiedPath,
            createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
        });

        if (createChatHistory && createChatData) {
            return res.status(staticStatusCode?.ok).json({
                status: staticStatus?.TRUE,
                message: {
                    id: createChatHistory.id,
                    userId,
                    question,
                    fileUsed: attachedFileModifiedPath,
                    answer: answer
                }
            });
        } else {
            return res.status(staticStatusCode?.ok).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.FAILED_TO_GENERATE_ANSWER
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

const saveChat = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const chatId = req?.body?.chatId;
            const chat = await ChatHistory.findOne({ "where": { "id": chatId } });
            if (!chat) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.CHAT_NOT_FOUND
                    });
            } else {
                const saveSubject = await UserSubject.create({
                    "id": crypto.randomBytes(6).toString("hex"),
                    "userId": req?.user?.id,
                    "subject": req?.body?.subject,
                    "subjectImage": req?.body?.subjectImage,
                    "chapterName": req?.body?.chapterName,
                    "title": req?.body?.title,
                    "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                })
                const updateChatHistory = await ChatHistory.update({
                    "subjectId": saveSubject?.id,
                    "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                }, { "where": { "id": chatId } });
                if (saveSubject && updateChatHistory[0] > 0) {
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
            const userId = req?.user?.id;
            let question = req?.body?.question || "";
            let extractedText = "";
            let imageBase64 = "";
            let ext = "";
            let attachedFileModifiedPath = null;

            const chat = await ChatHistory.findOne({ "where": { "id": chatId, "userId": userId } });
            if (!chat) {
                return res.status(staticStatusCode?.ok)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": staticMessage?.CHAT_NOT_FOUND
                    });
            } else {
                const subscriptionUsed = await User.findOne({
                    "where": {
                        "id": userId,
                        "useSubscription": false
                    }
                });
                if (subscriptionUsed?.useSubscription === false) {
                    const startOfToday = moment().startOf("day").format("YYYY-MM-DD HH:mm:ss");
                    const endOfToday = moment().endOf("day").format("YYYY-MM-DD HH:mm:ss");

                    const todayChatsCountData = await ChatHistory.findAll({
                        "where": {
                            "userId": userId,
                            "createdAt": {
                                [Op.between]: [startOfToday, endOfToday],
                            }
                        }
                    });
                    let countData = 0;
                    todayChatsCountData.forEach(elem => {
                        countData += elem.todayChatsCount;
                    });
                    if (countData >= 10) {  //(Per day chat limit 10 if user not purchase any subscription)
                        return res.status(staticStatusCode?.ok).json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.CHAT_LIMIT
                        });
                    }
                }
                if (req.file) {
                    const attachedFileUrl = `${req.file?.destination}/${req.file?.filename}`;
                    const attachedFileParts = attachedFileUrl.split("/");
                    attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;
                    const filePath = req.file.path;
                    const ext = path.extname(req.file.originalname).toLowerCase();
                    if (ext === ".pdf") {
                        const dataBuffer = fs.readFileSync(filePath);
                        const pdfData = await pdfParse(dataBuffer);
                        extractedText = pdfData.text;
                    } else if (ext === ".docx") {
                        const result = await mammoth.extractRawText({ path: filePath });
                        extractedText = result.value;
                    } else if ([".ppt", ".pptx"].includes(ext)) {
                        await new Promise((resolve, reject) => {
                            officeParser.parseOffice(filePath, (data, err) => {
                                if (err) reject(err);
                                else {
                                    extractedText = data;
                                    resolve();
                                }
                            });
                        });
                    } else if ([".png", ".jpg", ".jpeg"].includes(ext)) {
                        const ocr = await Tesseract.recognize(filePath, "eng");
                        extractedText = ocr.data.text;

                        // Convert image to text
                        const imgBuffer = fs.readFileSync(filePath);
                        imageBase64 = imgBuffer.toString("base64");
                    } else {
                        extractedText = "[Unsupported file type]";
                    }

                    // fs.unlinkSync(filePath); // Remove file after processing
                }

                const fullPrompt = extractedText ? `${question || ""}\n\nFile content:\n${extractedText}` : question;

                let messages = [];

                if (imageBase64) {
                    messages.push({
                        "role": "user",
                        "content": [
                            { "type": "text", "text": question || "Describe this image and generate a story." },
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": `data:image/${ext.slice(1)};base64,${imageBase64}`
                                }
                            }
                        ]
                    });
                } else {
                    messages.push({
                        "role": "user",
                        "content": fullPrompt
                    });
                }

                const completion = await openai.chat.completions.create({
                    "model": "gpt-4o",
                    "messages": messages,
                    "max_tokens": 1000
                });

                const answer = completion.choices[0].message.content;

                const updateChatHistory = await ChatHistory.update(
                    {
                        "todayChatsCount": (parseInt(chat?.todayChatsCount) + 1),
                        "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
                    },
                    {
                        "where": {
                            "id": chatId,
                            "userId": userId
                        }
                    });
                const createChatData = await ChatData.create({
                    "id": crypto.randomBytes(6).toString("hex"),
                    "userId": userId,
                    "chatId": chatId,
                    "question": question,
                    "answer": answer,
                    "file": attachedFileModifiedPath,
                    "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
                });
                if (createChatData && updateChatHistory[0] > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": {
                                "id": chatId,
                                "userId": userId,
                                "question": question,
                                "fileUsed": attachedFileModifiedPath,
                                "answer": answer
                            }
                        });
                } else {
                    return res.status(staticStatusCode?.InternalServerError)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.FAILED_TO_GENERATE_ANSWER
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

const countChat = async (req, res) => {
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
                        "as": "User",
                        "attributes": ["name", "email"]
                    }
                ],
                "group": ["ChatHistory.userId", "User.id", "User.name", "User.email"],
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

const getChat = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const id = req?.query?.chatId;
            const page = parseInt(req?.query?.page);
            const limit = parseInt(req?.query?.limit);
            const offset = (page - 1) * limit;
            const emptyObj = {};
            if (!page && !limit) {
                const userPrompt = await ChatHistory.findOne({
                    "where": { "id": id },
                    "include": [
                        {
                            "model": User,
                            "as": "User",
                            "attributes": ["id", "name", "email"]
                        },
                        {
                            "model": UserSubject,
                            "as": "UserSubject",
                            "attributes": ["id", "subject", "subjectImage", "chapterName", "title", "createdAt"]
                        },
                        {
                            "model": ChatData,
                            "as": "ChatData",
                            "attributes": ["id", "userId", "chatId", "question", "answer", "file", "createdAt"],
                            "separate": true,
                            "order": [["createdAt", "DESC"]] // Optional: sort by newest
                        }
                    ]
                });

                if (userPrompt) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.PROMPT_FOUND,
                            "data": userPrompt
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.PROMPT_NOT_FOUND,
                            "data": emptyObj
                        });
                }
            } else {
                const userPrompt = await ChatHistory.findOne({
                    "where": { "id": id },
                    "include": [
                        {
                            "model": User,
                            "as": "User",
                            "attributes": ["id", "name", "email"]
                        },
                        {
                            "model": UserSubject,
                            "as": "UserSubject",
                            "attributes": ["id", "subject", "subjectImage", "chapterName", "title", "createdAt"]
                        },
                        {
                            "model": ChatData,
                            "as": "ChatData",
                            "attributes": ["id", "userId", "chatId", "question", "answer", "file", "createdAt"],
                            "separate": true,           // Required for pagination
                            "limit": limit,
                            "offset": offset,
                            "order": [["createdAt", "DESC"]] // Optional: sort by newest
                        }
                    ]
                });

                const totalRows = await ChatData.count({
                    "where": { "chatId": id }
                });

                if (userPrompt) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": staticMessage?.PROMPT_FOUND,
                            "data": {
                                "page": parseInt(page),
                                "totalRows": totalRows,
                                "rows": userPrompt
                            }
                        });
                } else {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": staticMessage?.PROMPT_NOT_FOUND,
                            "data": emptyObj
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

// imageGenerator
const generateImage = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const { subject } = req.body;
            if (!subject) {
                return res.status(staticStatusCode?.badRequest)
                    .json({
                        "status": staticStatus?.FALSE,
                        "message": "Subject is required."
                    });
            } else {
                const prompt = `An educational, visually engaging image representing the subject of ${subject}, with classroom-themed elements.`;

                const imageUrls = [];

                for (let i = 0; i < 4; i++) {
                    const response = await openai.images.generate({
                        "model": "dall-e-3",
                        "prompt": prompt,
                        "n": 1,
                        "size": "1024x1024",
                    });

                    imageUrls.push(response.data[0].url);
                }

                if (imageUrls?.length > staticStatus?.ZERO) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": imageUrls
                        });

                } else {
                    return res.status(staticStatusCode?.badRequest)
                        .json({
                            "status": staticStatus?.FALSE,
                            "message": "No image generate in this moment."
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
    generate,
    saveChat,
    continueChat,
    countChat,
    getChat,
    generateImage
};