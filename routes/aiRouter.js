const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");
const upload = require("../middleware/image");
const aiController = require("../controllers/aiController");

module.exports = () => {
    router.post("/ask", jwtAuthentication?.jwtAuth, upload?.attachedFileData, aiController?.generate);
    router.post("/save", jwtAuthentication?.jwtAuth, aiController?.saveChat);
    router.post("/continue", jwtAuthentication?.jwtAuth, upload?.attachedFileData, aiController?.continueChat);
    router.get("/get-prompt", jwtAuthentication?.jwtAuth, aiController?.countChat);
    router.get("/get", jwtAuthentication?.jwtAuth, aiController?.getChat);
    router.post("/generate-image", jwtAuthentication?.jwtAuth, aiController?.generateImage);
    return router;
}