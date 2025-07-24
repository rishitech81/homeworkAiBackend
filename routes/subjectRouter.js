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
    router.get("/get-all-notes", jwtAuthentication?.jwtAuth, subjectController?.getAllNotes);
    router.get("/get-note/:id", jwtAuthentication?.jwtAuth, subjectController?.getNote);
    router.put("/update-note/:id", jwtAuthentication?.jwtAuth, subjectController?.updateNote);
    router.put("/update-book-mark", jwtAuthentication?.jwtAuth, subjectController?.updateBookMark);
    router.delete("/delete-note", jwtAuthentication?.jwtAuth, subjectController?.deleteNotes);

    
    // router.get("/get-all-subjects-and-chapters", jwtAuthentication?.jwtAuth, subjectController?.getAllSubjectsAndChapters);
    return router;
}