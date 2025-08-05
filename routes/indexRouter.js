const express = require("express");
const router = express.Router();

const userRouter = require("./userRouter")();
const subscriptionRouter = require("./subscriptionRouter")();
const userSubscriptionRouter = require("./userSubscriptionRouter")();
const subjectRouter = require("./subjectRouter")();
const aiRouter = require("./aiRouter")();
const dynamicContentRouter = require("./dynamicContentRouter")();

module.exports = () => {
    router.get("/", async (req, res) => {
        res.send("Welcome");
    });
    router.use("/user", userRouter);
    router.use("/subscription", subscriptionRouter);
    router.use("/user-subscription", userSubscriptionRouter);
    router.use("/ai", aiRouter);
    router.use("/subject", subjectRouter);
    router.use("/dynamic-content", dynamicContentRouter);

    return router;
}