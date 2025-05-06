const express = require("express");
const cors = require("cors");
const app = express();
require("dotenv").config();
app.use(express.json());
const PORT = process.env.PORT;

app.use(cors(({
  "origin": "*",
  "credentials": true,
  "optionSuccessStatus": 200,
})));

const dbConnect = require("./config/database");
const rootController = require("./routes/indexRouter")();
if (dbConnect) {
  app.use("/api", rootController);

  app.listen(PORT, () => {
    console.log(`The server is running on port ${PORT}`);

  });
}

const cron = require("node-cron");
const moment = require("moment");
const { Op } = require("sequelize");
const { Otp, UserSubscription } = require("./models/indexModel");
const staticFrequency = require("./static/frequency");
const staticStatus = require("./static/status");

// Cron job runs every 2 minutes
cron.schedule("*/2 * * * *", async () => {
  try {
    // console.log("cron job start")
    const deleted = await Otp.destroy({
      "where": {
        "expiresAt": { [Op.lt]: new Date() }
      }
    });
    if (deleted > 0) {
      console.log(`[CRON] Deleted ${deleted} expired OTP(s)`);
    }
  } catch (error) {
    console.error("[CRON] Error deleting expired OTPs:", error);
  }
});

cron.schedule("* * * * *", async () => {
  try {
    const today = moment().startOf("day").toDate();
    const tomorrow = moment().add(1, "days").startOf("day").toDate();

    // Update active subscriptions
    await UserSubscription.update(
      {
        "status": staticFrequency?.ACTIVE,
        "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
      },
      {
        "where": {
          "activeDate": {
            [Op.gte]: today,
            [Op.lt]: tomorrow
          }
        }
      }
    );

    // Update expired subscriptions
    await UserSubscription.update(
      {
        "status": staticFrequency?.EXPIRE,
        "expire": staticStatus?.TRUE,
        "updatedAt": moment().format("YYYY-MM-DD HH:mm:ss")
      },
      {
        "where": {
          "expireDate": {
            [Op.gte]: today,
            [Op.lt]: tomorrow
          }
        }
      }
    );
  } catch (error) {
    console.error("[CRON] Error updating subscription statuses:", error);
  }
});
