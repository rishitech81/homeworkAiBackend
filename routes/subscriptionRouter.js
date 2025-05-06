const express = require("express");
const router = express.Router();
const jwtAuthentication = require("../middleware/jwtAuth");
const subscriptionController = require("../controllers/subscriptionController");

module.exports = () => {
    router.post("/create", jwtAuthentication?.jwtAuth, subscriptionController?.create);
    router.get("/get-all", jwtAuthentication?.jwtAuth, subscriptionController?.getAll);
    router.get("/get/:id", jwtAuthentication?.jwtAuth, subscriptionController?.get);
    router.put("/update", jwtAuthentication?.jwtAuth, subscriptionController?.update);
    router.delete("/delete/:id", jwtAuthentication?.jwtAuth, subscriptionController?.drop);
    return router;
}