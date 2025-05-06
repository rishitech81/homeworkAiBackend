const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");

const subjectController = require("../controllers/subjectController");

module.exports = () => {
    router.post("/create", jwtAuthentication?.jwtAuth, subjectController?.create);
    router.get("/get-all", jwtAuthentication?.jwtAuth, subjectController?.getAll);
    router.put("/update", jwtAuthentication?.jwtAuth, subjectController?.update);
    // router.delete("/get-prompt", jwtAuthentication?.jwtAuth, subjectController?.drop);
    return router;
}