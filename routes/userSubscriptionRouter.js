const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");

const userSubscriptionController = require("../controllers/userSubscriptionController");

module.exports = () => {
    router.post("/purchase", jwtAuthentication?.jwtAuth, userSubscriptionController?.create);
    return router;
}