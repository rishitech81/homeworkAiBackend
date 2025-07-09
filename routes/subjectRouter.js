const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");

const subjectController = require("../controllers/subjectController");

module.exports = () => {
    router.post("/create", jwtAuthentication?.jwtAuth, subjectController?.create);

    router.post("/add-subject", jwtAuthentication?.jwtAuth, subjectController?.addSubject);
    router.post("/add-chapter", jwtAuthentication?.jwtAuth, subjectController?.addChapter);
    router.get("/get-all", jwtAuthentication?.jwtAuth, subjectController?.getAll);
    router.put("/update", jwtAuthentication?.jwtAuth, subjectController?.update);
    // router.delete("/get-prompt", jwtAuthentication?.jwtAuth, subjectController?.drop);
    router.get("/get-all-subjects", jwtAuthentication?.jwtAuth, subjectController?.getAllSubjects);
    router.get("/get-all-chapters", jwtAuthentication?.jwtAuth, subjectController?.getAllChaptersBySubject);
    
    router.get("/get-all-subjects-list", jwtAuthentication?.jwtAuth, subjectController?.getAllSubjectList);
    return router;
}