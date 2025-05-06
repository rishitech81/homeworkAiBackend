const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");

const aiController = require("../controllers/aiController");

module.exports = () => {
    router.post("/ask", jwtAuthentication?.jwtAuth, aiController?.generate);
    router.post("/save", jwtAuthentication?.jwtAuth, aiController?.saveChat);
    router.post("/continue", jwtAuthentication?.jwtAuth, aiController?.continueChat);
    router.get("/get-prompt", jwtAuthentication?.jwtAuth, aiController?.getPromptStats);
    return router;
}