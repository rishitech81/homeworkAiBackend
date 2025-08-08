const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");
const upload = require("../middleware/image");
const dynamicContentController = require("../controllers/dynamicContentController");

module.exports = () => {
    router.post("/add", jwtAuthentication?.jwtAuth, upload?.dynamicImageData, dynamicContentController?.create);
    router.get("/get-all", dynamicContentController?.getAll);
    router.get("/:id", dynamicContentController?.getDynamicContent);
    router.put("/:id", jwtAuthentication?.jwtAuth, upload?.dynamicImageData, dynamicContentController?.updateDynamicContent);
    router.delete("/delete", jwtAuthentication?.jwtAuth, dynamicContentController?.deleteDynamicContent);

    return router;
}