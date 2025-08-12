const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");

const userSubscriptionController = require("../controllers/userSubscriptionController");

module.exports = () => {
    router.post("/purchase", jwtAuthentication?.jwtAuth, userSubscriptionController?.create);
    router.get("/get-purchase-subscription", jwtAuthentication?.jwtAuth, userSubscriptionController?.getPurchaseSubscription);
    router.get("/get-coins", jwtAuthentication?.jwtAuth, userSubscriptionController?.getCoins);
    return router;
}