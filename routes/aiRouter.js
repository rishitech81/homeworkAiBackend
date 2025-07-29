const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");
const upload = require("../middleware/image");
const aiController = require("../controllers/aiController");

module.exports = () => {
    router.post("/ask", jwtAuthentication?.jwtAuth, upload?.attachedFileData, aiController?.generate);
    router.post("/save/chat", jwtAuthentication?.jwtAuth, aiController?.saveChat);
    // router.post("/save/subject", jwtAuthentication?.jwtAuth, aiController?.saveSubject);
    // router.post("/continue", jwtAuthentication?.jwtAuth, upload?.attachedFileData, aiController?.continueChat);
    router.get("/get-prompt", jwtAuthentication?.jwtAuth, aiController?.countChat);
    router.get("/get", jwtAuthentication?.jwtAuth, aiController?.getChat);
    router.get("/get-all", jwtAuthentication?.jwtAuth, aiController?.getAllChats);
    router.post("/generate-image", jwtAuthentication?.jwtAuth, aiController?.generateImage);

    
    router.get("/get-all-save-chat", jwtAuthentication?.jwtAuth, aiController?.getAllSavedChats);
    router.get("/get-all-subject-save-chat", jwtAuthentication?.jwtAuth, aiController?.getAllSavedSubjectChats);
    
    router.get("/count-prompts", jwtAuthentication?.jwtAuth, aiController?.countPromptsByDate);
    
    return router;
}