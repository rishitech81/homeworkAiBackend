const { Op, fn, col, literal, where } = require("sequelize");
const sequelize = require("../config/database");
const crypto = require("crypto");
const path = require("path");
const axios = require("axios");
const pdfParse = require("pdf-parse");
const xlsx = require("xlsx");
const { v4: uuidv4 } = require("uuid");
const officeParser = require("officeparser");
const mammoth = require("mammoth");
const Tesseract = require("tesseract.js");
const googleTTS = require("google-tts-api");
const fs = require("fs");
const moment = require("moment");
const { OpenAI } = require("openai");
const staticMessage = require("../static/message");
const staticStatus = require("../static/status");
const staticStatusCode = require("../static/statusCode");
const staticUser = require("../static/user");
const staticFrequency = require("../static/frequency");

const { User, ChatHistory, UserSubject, ChatData, SaveChat, UserSubscription, UsageHistory } = require("../models/indexModel");

const env = require("dotenv");
env.config();
const envImageUrl = process.env.DEV_MODE === "true" ? process.env.DEV_IMAGE_URL : process.env.PROD_IMAGE_URL;

const openai = new OpenAI({
    "apiKey": process.env.OPENAI_API_KEY,
});

const processAudio = async (filePath) => {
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

// const processDiagram = async (filePath, question) => {
//     let extractedText = "";
//     let fullPrompt = question;

//     if (filePath) {
//         const fileData = fs.readFileSync(filePath, "utf-8");
//         extractedText = fileData;
//         fullPrompt = question
//             ? `${question}\n\nFile content:\n${extractedText}`
//             : extractedText;
//     }

//     // if (!fullPrompt) {
//     //     fullPrompt = "Create a flowchart diagram describing a login authentication system.";
//     // }

//     const completion = await openai.chat.completions.create({
//         model: "gpt-4o",
//         messages: [
//             {
//                 role: "user",
//                 content: `${fullPrompt}\n\nPlease return the diagram in Mermaid.js format if possible.`,
//             },
//         ],
//         max_tokens: 1000,
//     });

//     return completion.choices[0].message.content;
// };

const processDiagram = async (question) => {
    if (!question) {
        throw new Error("Question (prompt) is required.");
    }

    // Create prompt for image generation
    const prompt = `Create an educational and visually clear diagram or image for: ${question}. 
    If it's a process, render it as a flowchart-style illustration. 
    If it's an object (like heart), generate a detailed diagram.`;

    // Generate image using DALL·E
    const response = await openai.images.generate({
        model: "dall-e-3",
        prompt: prompt,
        n: 1,                // number of images
        size: "1024x1024",   // image size
    });

    // Return image URL
    return response.data[0].url;
};

const ParaphraserText = async (question) => {
    const prompt = `Paraphrase the following sentence using simpler words. Keep it short and under 200 words:\n\n"${question}"`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
            {
                role: "user",
                content: prompt,
            },
        ],
        max_tokens: 600,
    });

    return completion.choices[0].message.content.trim();
};

const gradeEssay = async (question) => {
    const prompt = `
You are an academic writing evaluator. Grade the following essay out of 100 based on content, structure, grammar, clarity, and originality.
Provide:
- Score (/100)
- Brief feedback on strengths and areas of improvement.

Essay:
"""
${question}
"""
`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 600,
    });

    return completion.choices[0].message.content.trim();
};

const checkEssay = async (question) => {
    //const prompt = `
//You are an essay reviewer. Check the following essay for:
//- Grammar and punctuation errors
//- Clarity and coherence
//- Structure and logical flow
//- Vocabulary usage

//Then provide:
//1. A detailed feedback report (in about 100–150 words)
//2. A score out of 10 based on overall quality

//Essay:
//"${question}"
//`;

const prompt = `
You are an essay checker. Check the following essay for:
- Grammar and punctuation errors
- Clarity and coherence
- Structure and logical flow
- Vocabulary usage

Then correct the essay based on above points and provide back corrected same essay

Essay:
"${question}"
`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 700,
    });

    return completion.choices[0].message.content.trim();
};

const reviewResearchPaper = async (question) => {
    const prompt = `
You are an academic reviewer. Analyze the following research paper text and provide feedback in this **exact format**:

**Summary**:  
[Write a brief summary here]

**Clarity**:  
[Comment on whether the text is clear and understandable]

**Methodology**:  
[Evaluate the method used and whether it's sound and well-explained]

**Contribution**:  
[Explain if the paper contributes anything new or valuable]

**Structure**:  
[Assess whether the paper is logically organized]

**Grammar and Style**:  
[Comment on grammar issues, tone, and readability]

**Overall Score (out of 10)**:  
[Give a numeric score]

**Suggestions for Improvement**:  
[List concrete, actionable suggestions]

Now review this paper:

"${question}"
`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1000,
    });

    return completion.choices[0].message.content.trim();
};

const provideAns = async (question) => {
    let prompt = question

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1000,
    });

    return completion.choices[0].message.content.trim();
};

const extractQuizFromText = async (content) => {
    const prompt = `
Extract 5 multiple-choice quiz questions from the following content. For each question, provide:

1. The question
2. Four options labeled A, B, C, D
3. The correct answer
4. A brief explanation for the correct answer

Content:
"${content}"
`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o", // or "gpt-4"
        messages: [
            {
                role: "user",
                content: prompt
            }
        ],
        max_tokens: 1000
    });

    return completion.choices[0].message.content.trim();
};

const extractContent = async (filePath, ext) => {
    if (ext === ".pdf") {
        const data = await pdfParse(fs.readFileSync(filePath));
        return data.text;
    }
    if (ext === ".docx") {
        const result = await mammoth.extractRawText({ buffer: fs.readFileSync(filePath) });
        return result.value;
    }
    if (ext === ".xlsx" || ext === ".csv") {
        const workbook = xlsx.readFile(filePath);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        return xlsx.utils.sheet_to_csv(sheet);
    }
    if ([".png", ".jpg", ".jpeg"].includes(ext)) {
        const ocr = await Tesseract.recognize(filePath, "eng");
        return ocr.data.text;
    }
    return "[Unsupported file type]";
};

const generateImportMessage = async (content) => {
    const prompt = `
Hi there! I’m your AI assistant importing files and data. Based on the following content, summarize the key points or suggest what kind of analysis or conversion might help:

"${content}"
`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 800,
    });

    return completion.choices[0].message.content.trim();
};

const providePronounce = async (question) => {
    const prompt = `Hi there! I’m your AI assistant here to help you pronounce words and phrases correctly. 
            For the phrase: "${question}", give the phonetic spelling (IPA or simple English) and any pronunciation tips.`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 300,
    });

    // Generate audio URL
    const audioUrl = googleTTS.getAudioUrl(question, {
        lang: "en",
        slow: false,
        host: "https://translate.google.com",
    });
    return `${completion.choices[0].message.content.trim()}${audioUrl}`;
};

const surveyGenerate = async (content) => {
    const prompt = `
Hi there! I’m your AI assistant here to help you create, analyze, and interpret surveys for your research projects. Based on the following input, provide helpful suggestions or insights.

Text:
"${content}"

Please:
1. Summarize the key focus or findings.
2. Suggest improvements (if it’s a survey).
3. Offer interpretation or next research steps.
`;


    const completion = await openai.chat.completions.create({
        model: "gpt-4o", // or "gpt-4"
        messages: [
            {
                role: "user",
                content: prompt
            }
        ],
        max_tokens: 1000
    });

    return completion.choices[0].message.content.trim();
};

const reviewGenerate = async (content) => {
    const prompt = `
Hi there! I’m your AI assistant here to help you review research papers effectively. Based on the following content, please:

1. Summarize the paper
2. Highlight strengths and weaknesses
3. Suggest improvements

Research Paper Content:
"${content}"
`;


    const completion = await openai.chat.completions.create({
        model: "gpt-4o", // or "gpt-4"
        messages: [
            {
                role: "user",
                content: prompt
            }
        ],
        max_tokens: 1000
    });

    return completion.choices[0].message.content.trim();
};

const chartGenerate = async (content) => {
    const prompt = `
Hi there! I’m your AI assistant here to help you create and understand charts from your data.

Data:
${content}

Instructions:
1. Suggest the most suitable chart type (e.g., bar, line, pie).
2. Describe what this chart would reveal or explain.
3. Provide JSON configuration for a chart using Chart.js or QuickChart format.
`;

    const completion = await openai.chat.completions.create({
        model: "gpt-4o", // or "gpt-4"
        messages: [
            {
                role: "user",
                content: prompt
            }
        ],
        max_tokens: 1000
    });

    return completion.choices[0].message.content.trim();
};

// const generate = async (req, res) => {
//     try {
//         if (!(req?.user && req?.user?.userType === staticUser?.USER)) {
//             return res.status(staticStatusCode?.unauthorized).json({
//                 status: staticStatus?.FALSE,
//                 message: staticMessage?.UNAUTHORIZED
//             });
//         }
//         const userId = req?.user?.id;
//         const question = req?.body?.question || "";
//         let answer = "";
//         let attachedFileModifiedPath = null;
//         let type = req?.body?.type?.toLowerCase();

//         const subscriptionUsed = await User.findOne({
//             "where": {
//                 "id": userId
//             }
//         });
//         if (subscriptionUsed?.useSubscription === false) {
//             const startOfToday = moment().startOf("day").format("YYYY-MM-DD HH:mm:ss");
//             const endOfToday = moment().endOf("day").format("YYYY-MM-DD HH:mm:ss");

//             const todayChatsCountData = await ChatHistory.findAll({
//                 "where": {
//                     "userId": userId,
//                     "createdAt": {
//                         [Op.between]: [startOfToday, endOfToday],
//                     }
//                 }
//             });
//             let countData = 0;
//             todayChatsCountData.forEach(elem => {
//                 countData += parseInt(elem.todayChatsCount);
//             });

//             if (countData >= staticFrequency?.CHAT_LIMIT) {  //(Per day chat limit 10 if user not purchase any subscription)
//                 return res.status(staticStatusCode?.ok).json({
//                     "status": staticStatus?.FALSE,
//                     "message": staticMessage?.CHAT_LIMIT
//                 });
//             }
//         }

//         if (subscriptionUsed?.useSubscription === true) {
//             let subscription = await UserSubscription.findOne({
//                 "where": { "userId": userId, "status": staticFrequency?.ACTIVE }
//             });

//             if (!subscription) {
//                 return res.status(staticStatusCode?.ok)
//                     .json({
//                         "status": staticStatus?.FALSE,
//                         "message": staticMessage?.NO_ACTIVE_SUBSCRIPTION
//                     });
//             }

//             // Check tokens
//             if (subscription.tokensBalance <= 0) {
//                 return res.status(staticStatusCode?.ok)
//                     .json({
//                         "status": staticStatus?.FALSE,
//                         "message": staticMessage?.NOT_ENOUGH_TOKENS
//                     });
//             }
//         }

//         if (type === "diagramgenerator") {
//             if (req.file) {
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;
//             }
//             answer = await processDiagram(attachedFileModifiedPath, question);
//         } else if (type === "paraphraser") {
//             answer = await ParaphraserText(question);
//         } else if (type === "essaygrader") {
//             answer = await gradeEssay(question);
//         } else if (type === "essaychecker") {
//             answer = await checkEssay(question);
//         } else if (type === "researchpaperreviewer") {
//             if (req.file) {
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;

//                 const file = req.file;
//                 const ext = path.extname(file.originalname).toLowerCase();
//                 let content = await extractContent(file.path, ext);

//                 answer = await reviewResearchPaper(content);
//             } else {
//                 answer = await reviewResearchPaper(question);
//             }
//         } else if (type === "quizextract") {
//             if (req.file) {
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;

//                 const file = req.file;
//                 const ext = path.extname(file.originalname).toLowerCase();
//                 let content = await extractContent(file.path, ext);

//                 answer = await extractQuizFromText(content);
//             } else {
//                 answer = await extractQuizFromText(question);
//             }
//         } else if (type === "import") {

//             let content;
//             if (req.file) {
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;
//                 const file = req.file;
//                 const ext = path.extname(file.originalname).toLowerCase();
//                 content = await extractContent(file.path, ext);
//             }
//             if (!content || content.includes("Unsupported")) {
//                 fs.unlinkSync(file.path);
//                 return res.status(400).json({ status: false, message: "Unsupported or empty file" });
//             }

//             answer = await generateImportMessage(content);
//         } else if (type === "explain") {
//             let prompt = `Hi there! I'm your AI assistant here to help you understand any topic. 
//                         Ask me to explain concepts, solve problems step-by-step, or summarize key points.
//                         Here is the content:"${question}"`;
//             answer = await provideAns(prompt);
//         } else if (type === "rewrite") {
//             let prompt = `Hi there! I'm your AI assistant here to help you rewrite or simplify your study notes, 
//                         explanations, or textbook passages to make learning easier and clearer.
//                         Here is the content to simplify or rewrite for better understanding:"${question}"`;
//             answer = await provideAns(prompt);
//         } else if (type === "guides") {
//             let prompt = `Hi there! I'm your AI assistant—designed to help students create, customize, 
//                     and review study guides on various topics.${question
//                     ? `Create a structured and easy-to-follow study guide on the topic: "${question}".`
//                     : `Based on the content below, create a customized study guide students can review:\n\n"${question}"`}`;
//             answer = await provideAns(prompt);
//         } else if (type === "poem") {
//             let prompt = `Hi there! I'm your AI assistant—designed to help users craft poems with style, theme, 
//                     and tone options. Please write a poem based on the following:${question}".
//                     Make it creative, engaging, and true to the theme.`;
//             answer = await provideAns(prompt);
//         } else if (type === "blog") {
//             let prompt = `Hi there! I’m your AI assistant—designed to help users draft, outline, and polish blog posts.
//                     Task: ${question} Please ${question === "outline" ? "generate a detailed outline with section headers and key bullet points."
//                     : question === "polish" ? "improve and rewrite the following blog content for clarity, tone, and structure:\n\n" + question
//                         : "write a well-structured blog post with engaging content."}`;
//             answer = await provideAns(prompt);
//         } else if (type === "script") {
//             let prompt = `Hi there! I’m your AI assistant — designed to create engaging scripts.
//                     Help me by providing a topic, format (video, play, podcast), and key points.Topic: "${question}"
//                     Based on this, draft a compelling script with scene direction or dialogue. Make it fit the chosen format.`;
//             answer = await provideAns(prompt);
//         } else if (type === "story") {
//             let prompt = `Hi there! I’m your AI assistant — designed to help users create, develop, and polish stories.
//                     Here’s a story idea: "${question}"
//                     Please write a compelling story or a detailed story draft based on the above inputs. 
//                     Include vivid details, structure, and character development.`;
//             answer = await provideAns(prompt);
//         } else if (type === "newsarticle") {
//             let prompt = `Hi there! I'm your AI assistant — designed to help you write accurate and engaging news articles.
//                     Topic: ${question}`;
//             answer = await provideAns(prompt);
//         } else if (type === "refine") {
//             let prompt = `Hi there! I’m your AI assistant here to help users enhance their writing by making it more vivid, 
//                 polished, and impactful.Please revise the following text with that in mind:"${question}"`;
//             answer = await provideAns(prompt);
//         } else if (type === "debug") {
//             let prompt = `Hi there! I’m your AI assistant here to help you find and fix errors in your code.
//                  Below is a code snippet and a description of the issue. Help debug it and suggest a fix.
//                 --- Code:${question}Please provide an explanation and the corrected code.`;
//             answer = await provideAns(prompt);
//         } else if (type === "optimize") {
//             let prompt = `Hi there! I’m your AI assistant here to help you improve your code. 
//                     Share your code snippet, and I’ll suggest ways to make it faster, cleaner, and more efficient.
//                     Code:${question} Please return the cleaned-up and optimized version, along with explanation of improvements.`;
//             answer = await provideAns(prompt);
//         } else if (type === "pronounce") {
//             answer = await providePronounce(question);
//         } else if (type === "keywords") {
//             let prompt = `Hi there! I’m your AI assistant here to help you pull out the most important keywords from your text. 
//                     Here is the content:"${question}"Please extract and list the top keywords or key phrases (5 to 15 terms),
//                     preferably comma-separated.`;
//             answer = await provideAns(prompt);
//         } else if (type === "survey") {
//             if (req.file) {
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;

//                 const file = req.file;
//                 const ext = path.extname(file.originalname).toLowerCase();
//                 let content = await extractContent(file.path, ext);

//                 answer = await surveyGenerate(content);
//             } else {
//                 answer = await surveyGenerate(question);
//             }
//         } else if (type === "review") {
//             if (req.file) {
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;

//                 const file = req.file;
//                 const ext = path.extname(file.originalname).toLowerCase();
//                 let content = await extractContent(file.path, ext);

//                 answer = await reviewGenerate(content);
//             } else {
//                 answer = await reviewGenerate(question);
//             }
//         } else if (type === "chart") {
//             if (req.file) {
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;

//                 const file = req.file;
//                 const ext = path.extname(file.originalname).toLowerCase();
//                 let content = await extractContent(file.path, ext);

//                 answer = await chartGenerate(content);
//             } else {
//                 answer = await chartGenerate(question);
//             }
//         } else if (type === "map") {
//             let prompt = `Hi there! I’m your AI assistant to help you create maps from your location data or describe geographic visualizations.
//                     Here is the location data:${question} Instructions:
//                     1. Identify the most suitable map type (e.g., pin map, choropleth, heatmap, route map).
//                     2. Describe how the data would be represented geographically.
//                     3. (Optional) Suggest how this map can be created using a tool like Leaflet, Google Maps, or Mapbox.`;
//             answer = await provideAns(prompt);
//         } else if (type === "graph") {
//             let prompt = `Hi there! I’m your AI assistant here to help you create and explore graphs showing relationships or networks.
//                     Here’s the data or description:${question}
//                     Instructions:
//                     1. Identify the type of graph best suited (e.g., node-link, force-directed, hierarchical).
//                     2. Suggest how nodes and edges should be labeled or connected.
//                     3. Recommend a tool (e.g., D3.js, Cytoscape, NetworkX) to visualize it.
//                     4. Provide a summary of what this graph reveals about the relationships.`;
//             answer = await provideAns(prompt);
//         } else {
//             if (req.file) {
//                 const filePath = req.file.path;
//                 const ext = path.extname(req.file.originalname).toLowerCase();
//                 const attachedFileUrl = `${req.file.destination}/${req.file.filename}`;
//                 const attachedFileParts = attachedFileUrl.split("/");
//                 attachedFileModifiedPath = `${envImageUrl}${attachedFileParts.slice(1).join("/")}`;

//                 // Use helper modules
//                 if ([".mp3", ".wav", ".m4a", ".ogg"].includes(ext)) {
//                     answer = await processAudio(filePath);
//                 } else if (ext === ".pdf") {
//                     answer = await processPDF(filePath, question);
//                 } else if (ext === ".docx") {
//                     answer = await processDocx(filePath, question);
//                 } else if ([".ppt", ".pptx"].includes(ext)) {
//                     answer = await processPPT(filePath, question);
//                 } else if ([".png", ".jpg", ".jpeg"].includes(ext)) {
//                     answer = await processImage(filePath, ext, question);
//                 } else {
//                     answer = "[Unsupported file type]";
//                 }
//                 // fs.unlinkSync(filePath);
//             } else {
//                 const fullPrompt = question;

//                 const completion = await openai.chat.completions.create({
//                     model: "gpt-4o",
//                     messages: [{ role: "user", content: fullPrompt }],
//                     max_tokens: 1000
//                 });

//                 answer = completion.choices[0].message.content;
//             }
//         }
//         // Create chat history
//         let chatId = req?.query?.chatId;
//         if (chatId === undefined || chatId === null) {
//             const createChatHistory = await ChatHistory.create({
//                 "id": crypto.randomBytes(6).toString("hex"),
//                 "userId": userId,
//                 "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
//             });
//             const updateChatHistory = await ChatHistory.update(
//                 {
//                     "todayChatsCount": 1,
//                     "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
//                 },
//                 {
//                     "where": {
//                         "id": createChatHistory?.id,
//                         "userId": userId
//                     }
//                 });

//             // Calculate storage usage
//             if (subscriptionUsed?.useSubscription === true) {
//                 let subscription = await UserSubscription.findOne({
//                     "where": { "userId": userId, "status": staticFrequency?.ACTIVE }
//                 });
//                 let fileSizeBytes = req.file ? req.file.size : 0;
//                 let answerSizeBytes = Buffer.byteLength(answer, 'utf8');
//                 let usedStorageMB = (fileSizeBytes + answerSizeBytes) / (1024 * 1024);

//                 //Update storage
//                 let currentStorageMB = parseFloat(subscription?.storage);  //If stored as just number
//                 let newStorageMB = Math.max(currentStorageMB - usedStorageMB, 0);

//                 await UserSubscription.update(
//                     {
//                         "storage": newStorageMB.toFixed(2),
//                         "tokensBalance": subscription?.tokensBalance - 1
//                     },
//                     { "where": { "id": subscription?.id } }
//                 );
//             }

//             const createChatData = await ChatData.create({
//                 "id": crypto.randomBytes(6).toString("hex"),
//                 "userId": userId,
//                 "chatId": createChatHistory?.id,
//                 "question": question,
//                 "answer": answer,
//                 "file": attachedFileModifiedPath,
//                 "createdAt": moment().format("YYYY-MM-DD HH:mm:ss")
//             });
//             // console.log(createChatHistory, createChatData)
//             if (createChatHistory && createChatData) {
//                 return res.status(staticStatusCode?.ok).json({
//                     "status": staticStatus?.TRUE,
//                     "message": {
//                         "id": createChatHistory.id,
//                         "userId": userId,
//                         "question": question,
//                         "fileUsed": attachedFileModifiedPath,
//                         "answer": answer
//                     }
//                 });
//             } else {
//                 return res.status(staticStatusCode?.ok).json({
//                     "status": staticStatus?.FALSE,
//                     "message": staticMessage?.FAILED_TO_GENERATE_ANSWER
//                 });
//             }
//         } else {
//             if (subscriptionUsed?.useSubscription === true) {
//                 let subscription = await UserSubscription.findOne({
//                     "where": { "userId": userId, "status": staticFrequency?.ACTIVE }
//                 });
//                 let fileSizeBytes = req.file ? req.file.size : 0;
//                 let answerSizeBytes = Buffer.byteLength(answer, 'utf8');
//                 let usedStorageMB = (fileSizeBytes + answerSizeBytes) / (1024 * 1024);

//                 // Update storage
//                 let currentStorageMB = parseFloat(subscription?.storage); //If stored as just number
//                 let newStorageMB = Math.max(currentStorageMB - usedStorageMB, 0);

//                 await UserSubscription.update(
//                     {
//                         "storage": newStorageMB.toFixed(2),
//                         "tokensBalance": subscription?.tokensBalance - 1
//                     },
//                     { "where": { "id": subscription?.id } }
//                 );
//             }
//             await continueChat(req, res, chatId, userId, question, answer, attachedFileModifiedPath);

//         }
//     } catch (error) {
//         console.log(error)
//         return res.status(staticStatusCode?.InternalServerError)
//             .json({
//                 "status": staticStatus?.FALSE,
//                 "message": `${error}`
//             });
//     }
// };

const generate = async (req, res) => {
    try {
        // Auth Check
        if (!(req?.user && req?.user?.userType === staticUser?.USER)) {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED
            });
        }

        const userId = req.user.id;
        const question = req.body?.question || "";
        let type = req.body?.type?.toLowerCase();
        let attachedFileModifiedPath = null;
        let answer = "";

        // Subscription and chat limit check
        const subscriptionUsed = await User.findOne({ where: { id: userId } });
        if (!await checkUserLimit(subscriptionUsed, userId)) {
            return res.status(staticStatusCode?.ok).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.CHAT_LIMIT
            });
        }

        // Subscription type validation
        let activeSubscription = await UserSubscription.findOne({ where: { userId: userId, status: staticFrequency.ACTIVE } });
        if (activeSubscription) {
            if (activeSubscription?.tokensBalance !== null && activeSubscription?.tokensBalance <= 0) {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: staticMessage?.NOT_ENOUGH_TOKENS
                });
            }

            if (activeSubscription?.type === "go") {
                if (type && type !== "default") {
                    return res.status(staticStatusCode?.ok).json({
                        status: staticStatus?.FALSE,
                        message: "Please upgrade your subscription"
                    });
                }
            } else if (activeSubscription?.type !== "pro") {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: "Invalid subscription type"
                });
            }
        }
        // File handling
        let content = null;
        if (req.file) {
            attachedFileModifiedPath = getFileUrl(req.file);
            const ext = path.extname(req.file.originalname).toLowerCase();
            content = await extractContent(req.file.path, ext);
        }

        // Task handler map (only for Pro users)
        const taskHandlers = {
            diagramgenerator: () => processDiagram(question),
            paraphraser: () => ParaphraserText(question),
            essaygrader: () => gradeEssay(question),
            essaychecker: () => checkEssay(question),
            researchpaperreviewer: () => content ? reviewResearchPaper(content) : reviewResearchPaper(question),
            quizextract: () => content ? extractQuizFromText(content) : extractQuizFromText(question),
            import: () => {
                if (!content || content.includes("Unsupported")) {
                    fs.unlinkSync(req.file.path);
                    throw new Error("Unsupported or empty file");
                }
                return generateImportMessage(content);
            },
            explain: () => provideAns(buildPrompt("explain", question)),
            rewrite: () => provideAns(buildPrompt("rewrite", question)),
            guides: () => provideAns(buildPrompt("guides", question)),
            poem: () => provideAns(buildPrompt("poem", question)),
            blog: () => provideAns(buildPrompt("blog", question)),
            script: () => provideAns(buildPrompt("script", question)),
            story: () => provideAns(buildPrompt("story", question)),
            newsarticle: () => provideAns(buildPrompt("newsarticle", question)),
            refine: () => provideAns(buildPrompt("refine", question)),
            debug: () => provideAns(buildPrompt("debug", question)),
            optimize: () => provideAns(buildPrompt("optimize", question)),
            pronounce: () => providePronounce(question),
            keywords: () => provideAns(buildPrompt("keywords", question)),
            survey: () => content ? surveyGenerate(content) : surveyGenerate(question),
            review: () => content ? reviewGenerate(content) : reviewGenerate(question),
            chart: () => content ? chartGenerate(content) : chartGenerate(question),
            map: () => provideAns(buildPrompt("map", question)),
            graph: () => provideAns(buildPrompt("graph", question)),
        };

        // go users → plain question only
        let chatId = req?.query?.chatId;
        if (activeSubscription?.type === "go") {
            answer = await handleFileOrPrompt(req.file, question, chatId);

        }
        // Pro users → allow type-based handlers
        else if (activeSubscription?.type === "pro") {
            if (taskHandlers[type]) {
                answer = await taskHandlers[type]();
            } else {
                answer = await handleFileOrPrompt(req.file, question, chatId);

            }
        } else {
            answer = await handleFileOrPrompt(req.file, question, chatId);

        }

        // Save chat history

        if (!chatId) {
            chatId = await createChat(userId, question, answer, attachedFileModifiedPath, subscriptionUsed);
        } else {
            if (subscriptionUsed?.useSubscription) {
                await updateSubscriptionUsage(userId, chatId, req.file, question, answer);
            }
            await continueChat(req, res, chatId, userId, question, answer, attachedFileModifiedPath);
            return;
        }

        return res.status(staticStatusCode?.ok).json({
            status: staticStatus?.TRUE,
            message: { id: chatId, userId, question, fileUsed: attachedFileModifiedPath, answer }
        });

    } catch (error) {
        console.log(error);
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

function getFileUrl(file) {
    const parts = `${file.destination}/${file.filename}`.split("/");
    return `${envImageUrl}${parts.slice(1).join("/")}`;
}

async function checkUserLimit(subscriptionUsed, userId) {
    if (subscriptionUsed?.useSubscription) return true;

    const start = moment().startOf("day").format("YYYY-MM-DD HH:mm:ss");
    const end = moment().endOf("day").format("YYYY-MM-DD HH:mm:ss");

    const todayChats = await ChatHistory.findAll({
        where: { userId, createdAt: { [Op.between]: [start, end] } }
    });

    const count = todayChats.reduce((acc, elem) => acc + parseInt(elem.todayChatsCount), 0);
    return count < staticFrequency?.CHAT_LIMIT;
}

async function handleFileOrPrompt(file, question, chatId) {
    if (!file) {
        // Get previous chat history for context
        let messages = [];

        if (chatId) {
            const previousChats = await ChatData.findAll({
                where: { chatId },
                order: [["createdAt", "ASC"]],
                limit: 5 // limit to last 5 Q&A for context
            });
            previousChats.forEach(c => {
                messages.push({ role: "user", content: c.question });
                messages.push({ role: "assistant", content: c.answer });
            });
        }

        // Add current user question
        messages.push({ role: "user", content: question });

        const completion = await openai.chat.completions.create({
            model: "gpt-4o",
            messages,
            max_tokens: 1000
        });

        return completion.choices[0].message.content;
    }

    // Your existing file handlers remain same
    const filePath = file.path;
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".mp3", ".wav", ".m4a", ".mp4", ".mpeg", ".mpga", ".webm", ".ogg"].includes(ext)) return processAudio(filePath);
    if (ext === ".pdf") return processPDF(filePath, question);
    if (ext === ".docx") return processDocx(filePath, question);
    if ([".ppt", ".pptx"].includes(ext)) return processPPT(filePath, question);
    if ([".png", ".jpg", ".jpeg"].includes(ext)) return processImage(filePath, ext, question);
    return "[Unsupported file type]";
}

function buildPrompt(type, question) {
    const prompts = {
        explain: `Explain step-by-step: "${question}"`,
        rewrite: `Rewrite/simplify: "${question}"`,
        guides: `Create a study guide for: "${question}"`,
        poem: `Write a poem about: "${question}"`,
        blog: `Write/polish blog post: "${question}"`,
        script: `Draft a script for: "${question}"`,
        story: `Write a story draft: "${question}"`,
        newsarticle: `Write a news article: "${question}"`,
        refine: `Polish this text: "${question}"`,
        debug: `Debug this code: "${question}"`,
        optimize: `Optimize this code: "${question}"`,
        keywords: `Extract keywords from: "${question}"`,
        map: `Create a map visualization for: "${question}"`,
        graph: `Describe graph relationships for: "${question}"`
    };
    return prompts[type];
}

async function createChat(userId, question, answer, fileUrl, subscriptionUsed) {
    const chat = await ChatHistory.create({
        id: crypto.randomBytes(6).toString("hex"),
        userId,
        createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
    });
    await ChatHistory.update({ todayChatsCount: 1 }, { where: { id: chat.id, userId } });

    if (subscriptionUsed?.useSubscription) {
        await updateSubscriptionUsage(userId, chat?.id, fileUrl, question, answer);
    }

    await ChatData.create({
        id: crypto.randomBytes(6).toString("hex"),
        userId,
        chatId: chat?.id,
        question,
        answer,
        file: fileUrl,
        createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
    });
    return chat.id;
}

// async function updateSubscriptionUsage(userId, chatId, file, question, answer) {
//     try {
//         // 1. Fetch active subscription
//         const subscription = await UserSubscription.findOne({
//             where: {
//                 userId: userId,
//                 status: staticFrequency?.ACTIVE
//             }
//         });

//         if (!subscription) {
//             throw new Error("No active subscription found for this user.");
//         }

//         // 2. Calculate storage usage
//         let fileSizeBytes = file ? file.size : 0;
//         console.log("File Size (Bytes):", file.size);
//         let answerSizeBytes = Buffer.byteLength(answer || "", "utf8");
//         let usedStorageMB = (fileSizeBytes + answerSizeBytes) / (1024 * 1024);
//         console.log("Used Storage (MB):", usedStorageMB);
//         usedStorageMB = Number(usedStorageMB.toFixed(2));
//         console.log("Used Storage (MB) after rounding:", usedStorageMB);
//         let currentStorageMB = Number(subscription?.storage) || 0;
//         console.log("Current Storage (MB):", currentStorageMB);
//         let newStorageMB = Math.max(currentStorageMB - usedStorageMB, 0);
//         console.log("New Storage (MB):", newStorageMB);
//         newStorageMB = Number(newStorageMB.toFixed(2));
//         console.log("New Storage (MB) after rounding:", newStorageMB);
//         // 3. Calculate tokens usage
//         const questionChars = (question || "").replace(/\s+/g, "").length;
//         const answerChars = (answer || "").replace(/\s+/g, "").length;
//         const usedTokens = questionChars + answerChars;

//         let currentTokens = Number(subscription?.tokensBalance) || 0;
//         let newTokensBalance = Math.max(currentTokens - usedTokens, 0);

//         // 4. Update subscription
//         const [updated] = await UserSubscription.update(
//             {
//                 storage: newStorageMB,
//                 tokensBalance: newTokensBalance
//             },
//             { where: { id: subscription?.id } }
//         );

//         if (updated === 0) {
//             console.error("No rows updated. Check subscription.id:", subscription?.id);
//         }

//         // 5. Insert usage history
//         await UsageHistory.create({
//             id: crypto.randomBytes(6).toString("hex"),
//             userId: userId,
//             chatId: chatId,
//             subscriptionId: subscription.id,
//             usedTokens: usedTokens,
//             usedStorage: usedStorageMB,
//             createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
//         });

//         // 6. Return results
//         return {
//             newStorageMB,
//             newTokensBalance,
//             usedTokens,
//             usedStorageMB
//         };

//     } catch (error) {
//         console.error("Error updating subscription usage:", error.message);
//         throw error;
//     }
// }

async function getFileSize(file) {
    if (file && file.size) return file.size;

    if (typeof file === "string") {
        try {
            // Remove host part if it's a URL
            let filePath = file.startsWith("http") ? new URL(file).pathname : file;
            // Remove leading slash from pathname
            if (filePath.startsWith("/")) filePath = filePath.slice(1);
            // Resolve to backend folder (adjust ".." based on __dirname)
            const absolutePath = path.join(__dirname, "..", filePath);
            const stats = await fs.promises.stat(absolutePath);
            return stats.size;
        } catch (err) {
            console.error("Error reading file size from path:", err.message);
            return 0;
        }
    }

    return 0;
}

async function updateSubscriptionUsage(userId, chatId, file, question, answer) {
    try {
        // 1. Fetch active subscription
        const subscription = await UserSubscription.findOne({
            where: {
                userId: userId,
                status: staticFrequency?.ACTIVE
            }
        });

        if (!subscription) {
            throw new Error("No active subscription found for this user.");
        }

        // 2. Calculate storage usage
        const fileSizeBytes = await getFileSize(file);

        const answerSizeBytes = Buffer.byteLength(answer || "", "utf8");
        let usedStorageMB = (fileSizeBytes + answerSizeBytes) / (1024 * 1024);
        usedStorageMB = Number(usedStorageMB.toFixed(2));

        const currentStorageMB = Number(subscription?.storage) || 0;
        let newStorageMB = Math.max(currentStorageMB - usedStorageMB, 0);
        newStorageMB = Number(newStorageMB.toFixed(2));

        // 3. Calculate tokens usage
        const questionChars = (question || "").replace(/\s+/g, "").length;
        const answerChars = (answer || "").replace(/\s+/g, "").length;
        const usedTokens = questionChars + answerChars;

        const currentTokens = Number(subscription?.tokensBalance) || 0;
        const newTokensBalance = Math.max(currentTokens - usedTokens, 0);

        // 4. Update subscription
        const [updated] = await UserSubscription.update(
            {
                storage: newStorageMB,
                tokensBalance: newTokensBalance
            },
            { where: { id: subscription?.id } }
        );

        if (updated === 0) {
            console.error("No rows updated. Check subscription.id:", subscription?.id);
        }

        // 5. Insert usage history
        await UsageHistory.create({
            id: crypto.randomBytes(6).toString("hex"),
            userId: userId,
            chatId: chatId,
            subscriptionId: subscription.id,
            usedTokens: usedTokens,
            usedStorage: usedStorageMB,
            createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
        });

        // 6. Return results
        return {
            newStorageMB,
            newTokensBalance,
            usedTokens,
            usedStorageMB
        };

    } catch (error) {
        console.error("Error updating subscription usage:", error.message);
        throw error;
    }
}

const saveChat = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const chatId = req?.body?.chatId;
            const subjectId = req?.body?.chapterId;

            const chat = await ChatHistory.findOne({ where: { id: chatId } });
            if (!chat) {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: staticMessage?.CHAT_NOT_FOUND
                });
            }

            // chatData is an array
            let chatData = req?.body?.chatData || [];

            if (Array.isArray(chatData) && chatData.length > 0) {
                for (let i = 0; i < chatData.length; i++) {
                    if (chatData[i]?.imageUrl) {
                        try {
                            const response = await axios({
                                url: chatData[i].imageUrl,
                                method: "GET",
                                responseType: "stream"
                            });

                            // Ensure directory exists
                            const dirPath = path.join(__dirname, "../images/chatImages");
                            if (!fs.existsSync(dirPath)) {
                                fs.mkdirSync(dirPath, { recursive: true });
                            }

                            // Generate unique file name
                            const ext = path.extname(new URL(chatData[i].imageUrl).pathname) || ".png";
                            const fileName = `chatImg_${uuidv4()}${ext}`;
                            const savePath = path.join(dirPath, fileName);

                            const writer = fs.createWriteStream(savePath);
                            response.data.pipe(writer);

                            await new Promise((resolve, reject) => {
                                writer.on("finish", resolve);
                                writer.on("error", reject);
                            });

                            // Replace URL with server path
                            chatData[i].imageUrl = `${envImageUrl}images/chatImages/${fileName}`;
                        } catch (err) {
                            console.error("Image download failed:", err.message);
                            return res.status(staticStatusCode?.ok).json({
                                status: staticStatus?.FALSE,
                                message: "One or more chat images could not be downloaded"
                            });
                        }
                    }
                }
            }

            // Update chat history
            await ChatHistory.update(
                {
                    subjectId: subjectId,
                    updatedAt: moment().format("YYYY-MM-DD HH:mm:ss")
                },
                { where: { id: chatId } }
            );

            // Save chat
            const saveChatData = await SaveChat.create({
                id: crypto.randomBytes(6).toString("hex"),
                userId: req?.user?.id,
                chatId: chatId,
                subjectId: subjectId,
                chatData: chatData, // full array saved
                notes: req?.body?.title,
                createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
            });

            if (saveChatData) {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.TRUE,
                    message: staticMessage?.CHAT_SAVE
                });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: staticMessage?.CHAT_NOT_SAVE
                });
            }
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

const continueChat = async (req, res, chatId, userId, question, answer, attachedFileModifiedPath) => {
    try {
        const chat = await ChatHistory.findOne({ "where": { "id": chatId, "userId": userId } });
        if (!chat) {
            return res.status(staticStatusCode?.ok)
                .json({
                    "status": staticStatus?.FALSE,
                    "message": staticMessage?.CHAT_NOT_FOUND
                });
        } else {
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
            // if (createChatData && updateChatHistory[0] > 0) {
            if (createChatData) {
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
    } catch (error) {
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
            const { startDate, endDate, page, limit, search } = req?.query;

            const whereClause = {};

            // Date range filter
            if (startDate && endDate) {
                whereClause.createdAt = {
                    [Op.between]: [
                        moment(startDate, "DD/MM/YYYY").startOf("day").toDate(),
                        moment(endDate, "DD/MM/YYYY").endOf("day").toDate()
                    ]
                };
            }

            // Pagination
            const offset = (parseInt(page) - 1) * parseInt(limit);

            // Include search filter for user email or name
            const includeCondition = {
                model: User,
                as: "User",
                attributes: ["name", "email"]
            };

            if (search) {
                includeCondition.where = {
                    [Op.or]: [
                        { name: { [Op.like]: `%${search}%` } },
                        { email: { [Op.like]: `%${search}%` } }
                    ]
                };
            }

            // Query prompts
            const userPrompt = await ChatHistory.findAll({
                where: whereClause,
                attributes: [
                    "userId",
                    [sequelize.fn("COUNT", sequelize.col("ChatHistory.id")), "promptCount"],
                    [sequelize.fn("MAX", sequelize.col("ChatHistory.createdAt")), "lastPromptAt"]
                ],
                include: [includeCondition],
                group: ["ChatHistory.userId", "User.id", "User.name", "User.email"],
                order: [[sequelize.fn("MAX", sequelize.col("ChatHistory.createdAt")), "DESC"]],
                limit: parseInt(limit),
                offset: offset,
                raw: true,
                nest: true
            });

            // Count total unique users (with same filters)
            const totalUsers = await ChatHistory.count({
                distinct: true,
                col: "userId",
                where: whereClause,
                include: search ? [includeCondition] : []
            });

            if (userPrompt && userPrompt.length > staticStatus?.ZERO) {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.TRUE,
                    message: staticMessage?.PROMPTS_ARE_FOUND,
                    page: parseInt(page),
                    totalRows: totalUsers,
                    rows: userPrompt
                });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: staticMessage?.PROMPTS_ARE_NOT_FOUND
                });
            }
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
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
                            "attributes": ["id", "subject", "subjectImage", "chapterName", "createdAt"]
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
                            "attributes": ["id", "subject", "subjectImage", "chapterName", "createdAt"]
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

                // const imageUrls = [];

                // for (let i = 0; i < 4; i++) {
                const response = await openai.images.generate({
                    "model": "dall-e-3",
                    "prompt": prompt,
                    "n": 1,
                    "size": "1024x1024",
                });

                // imageUrls.push(response.data[0].url);
                // }

                if (response?.data && response?.data.length > 0) {
                    return res.status(staticStatusCode?.ok)
                        .json({
                            "status": staticStatus?.TRUE,
                            "message": response.data[0].url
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

const getAllChats = async (req, res) => {
    try {
        if (req?.user && (req?.user?.userType === staticUser?.ADMIN || req?.user?.userType === staticUser?.USER)) {
            const page = parseInt(req?.query?.page);
            const limit = parseInt(req?.query?.limit);
            const offset = (page - 1) * limit;
            const emptyObj = {};

            // Build where condition
            let userId = {};
            if (req?.user?.userType === staticUser?.USER) {
                userId = req?.user?.id; // only their own chats
            } else {
                userId = req?.query?.userId;
            }

            const { count: totalRows, rows: chatHistories } = await ChatHistory.findAndCountAll({
                where: { userId },
                limit,
                offset,
                order: [["createdAt", "DESC"]],
                include: [
                    {
                        model: User,
                        as: "User",
                        attributes: ["id", "name", "email"]
                    },
                    {
                        model: UserSubject,
                        as: "UserSubject",
                        attributes: ["id", "subject", "subjectImage", "chapterName", "title", "createdAt"]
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

            if (chatHistories.length > 0) {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.TRUE,
                    message: staticMessage?.PROMPT_FOUND,
                    data: {
                        page,
                        totalRows,
                        totalPages: Math.ceil(totalRows / limit),
                        rows: chatHistories
                    }
                });
            } else {
                return res.status(staticStatusCode?.ok).json({
                    status: staticStatus?.FALSE,
                    message: staticMessage?.PROMPT_NOT_FOUND,
                    data: emptyObj
                });
            }
        } else {
            return res.status(staticStatusCode?.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

const getAllSavedChats = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const { page, limit } = req.query;

            const pagination = {};
            if (page && limit) {
                pagination.offset = (parseInt(page) - 1) * parseInt(limit);
                pagination.limit = parseInt(limit);
            }

            const savedChats = await SaveChat.findAll({
                where: { userId: req?.user?.id },
                order: [['createdAt', 'DESC']],
                include: [
                    {
                        model: UserSubject,
                        as: 'subjectData',
                        attributes: ['subject', 'chapterName'],
                        required: false
                    }
                ],
                ...pagination,
                raw: true,
                nest: true
            });

            return res.status(staticStatusCode.ok).json({
                status: staticStatus?.TRUE,
                message: staticMessage?.CHAT_FOUND,
                page: page ? parseInt(page) : null,
                totalRows: savedChats?.length,
                rows: savedChats
            });
        } else {
            return res.status(staticStatusCode.unauthorized).json({
                status: staticStatus?.FALSE,
                message: staticMessage?.UNAUTHORIZED
            });
        }
    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: `${error}`
        });
    }
};

const getAllSavedSubjectChats = async (req, res) => {
    try {
        if (req?.user && req?.user?.userType === staticUser?.USER) {
            const { page, limit } = req?.query;
            let subject = req?.query?.subject ? req?.query?.subject.toLowerCase() : null;

            const pagination = {};
            if (page && limit) {
                pagination.offset = (parseInt(page) - 1) * parseInt(limit);
                pagination.limit = parseInt(limit);
            }

            // Base condition
            const whereCondition = { userId: req?.user?.id };

            // Subject include
            const subjectInclude = {
                model: UserSubject,
                as: "subjectData",
                attributes: ["subject", "chapterName"
                    // [fn("LOWER", col("subjectData.subject")), "subject"],
                    // [fn("LOWER", col("subjectData.chapterName")), "chapterName"]
                ],
                required: !!subject
            };

            // Use Sequelize.where with LOWER for filtering
            if (subject) {
                subjectInclude.where = where(
                    fn("LOWER", col("subjectData.subject")),
                    subject
                );
            }

            const savedChats = await SaveChat.findAll({
                where: whereCondition,
                order: [["createdAt", "DESC"]],
                include: [subjectInclude],
                ...pagination,
                raw: true,
                nest: true
            });

            // Count unique chapterNames
            const uniqueChapters = new Set(
                savedChats.map(chat => chat.subjectData?.chapterName).filter(Boolean)
            );

            return res.status(staticStatusCode.ok).json({
                status: staticStatus.TRUE,
                message: staticMessage.CHAT_FOUND,
                page: page ? parseInt(page) : null,
                totalRows: savedChats.length,
                chapterCount: uniqueChapters.size,
                rows: savedChats
            });
        } else {
            return res.status(staticStatusCode.unauthorized).json({
                status: staticStatus.FALSE,
                message: staticMessage.UNAUTHORIZED
            });
        }
    } catch (error) {
        return res.status(staticStatusCode.InternalServerError).json({
            status: staticStatus.FALSE,
            message: `${error}`
        });
    }
};

const countPromptsByDate = async (req, res) => {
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
            endDate = moment(); // Up to current day of this month
            dateFormat = "%d-%m-%Y";
            loopFormat = "DD-MM-YYYY";
            loopUnit = "day";
        } else if (filterType === "yearly") {
            startDate = moment().startOf("year");
            endDate = moment(); // Up to current month
            dateFormat = "%m-%Y";
            loopFormat = "MM-YYYY";
            loopUnit = "month";
        } else {
            return res.status(staticStatusCode?.badRequest).json({
                status: staticStatus?.FALSE,
                message: "Invalid filter. Use 'daily', 'monthly', or 'yearly'."
            });
        }

        // Get prompt counts grouped by formatted date
        const promptData = await ChatData.findAll({
            attributes: [
                [fn("DATE_FORMAT", col("createdAt"), dateFormat), "date"],
                [fn("COUNT", col("id")), "prompts"]
            ],
            where: {
                createdAt: {
                    [Op.between]: [startDate.toDate(), endDate.toDate()]
                }
            },
            group: [literal(`DATE_FORMAT(createdAt, '${dateFormat}')`)],
            order: [literal(`DATE_FORMAT(createdAt, '${dateFormat}')`)]
        });

        // Convert results to a map for fast lookup
        const promptMap = {};
        promptData.forEach(entry => {
            promptMap[entry.get("date")] = parseInt(entry.get("prompts"));
        });

        // Loop through expected range to fill all dates/months
        const result = [];
        const current = startDate.clone();
        while (current.isSameOrBefore(endDate, loopUnit)) {
            const formatted = current.format(loopFormat); // e.g., 01-07-2025 or 07-2025
            result.push({
                date: formatted,
                prompts: promptMap[formatted] || 0
            });
            current.add(1, loopUnit);
        }

        return res.status(staticStatusCode?.ok).json({
            status: staticStatus?.TRUE,
            message: `Chat count for ${filterType}`,
            count: result
        });

    } catch (error) {
        return res.status(staticStatusCode?.InternalServerError).json({
            status: staticStatus?.FALSE,
            message: error?.message || "Something went wrong"
        });
    }
};


module.exports = {
    generate,
    saveChat,
    getAllSavedChats,
    countChat,
    getChat,
    getAllChats,
    generateImage,
    getAllSavedSubjectChats,
    countPromptsByDate
};