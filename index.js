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
  app.use("/images", express.static("images"));
  app.use(express.urlencoded({ "extended": true }));

  app.listen(PORT, () => {
    console.log(`The server is running on port ${PORT}`);

  });
}

const cron = require("node-cron");
const moment = require("moment");
const { Op, Sequelize } = require("sequelize");
const { Otp, UserSubscription, User } = require("./models/indexModel");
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
    const today = moment().startOf("day").format("YYYY-MM-DD HH:mm:ss");
    const tomorrow = moment().add(1, "days").startOf("day").format("YYYY-MM-DD HH:mm:ss");

    // Activate subscriptions
    const [activeCount] = await UserSubscription.update(
      {
        status: staticFrequency?.ACTIVE,
        updatedAt: moment().format("YYYY-MM-DD HH:mm:ss")
      },
      {
        where: {
          activeDate: { [Op.between]: [today, tomorrow] }
        }
      }
    );

    if (activeCount > 0) {
      await User.update(
        { useSubscription: true },
        {
          where: {
            id: {
              [Op.in]: Sequelize.literal(
                `(SELECT userId FROM UserSubscriptions WHERE status='${staticFrequency?.ACTIVE}')`
              )
            }
          }
        }
      );
    }

    //  Expire subscriptions
    const [expireCount] = await UserSubscription.update(
      {
        status: staticFrequency?.EXPIRE,
        expire: staticStatus?.TRUE,
        updatedAt: moment().format("YYYY-MM-DD HH:mm:ss")
      },
      {
        where: {
          expireDate: { [Op.between]: [today, tomorrow] }
        }
      }
    );

    if (expireCount > 0) {
      await User.update(
        { useSubscription: false },
        {
          where: {
            id: {
              [Op.in]: Sequelize.literal(
                `(SELECT userId FROM UserSubscriptions WHERE status='${staticFrequency?.EXPIRE}')`
              )
            }
          }
        }
      );
    }

  } catch (error) {
    console.error("[CRON] Error updating subscription statuses:", error);
  }
});


// const axios = require("axios");
// const envClientId = process.env.CLIENT_ID;
// const envClientSecret = process.env.CLIENT_SECRET;
// const redirect_uri = "http://localhost:5000/auth/google/callback";

// // Redirect to Google OAuth
// app.get("/auth/google", (req, res) => {
//   const scope = [
//     "https://www.googleapis.com/auth/userinfo.email",
//     "https://www.googleapis.com/auth/userinfo.profile"
//   ].join(" ");

//   const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=${envClientId}&redirect_uri=${redirect_uri}&scope=${scope}&access_type=offline`;
//   // console.log("authUrl", authUrl)
//   res.redirect(authUrl);
// });

// // Handle OAuth Callback
// app.get("/auth/google/callback", async (req, res) => {
//   const code = req.query.code;
//   try {
//     const { data: tokenData } = await axios.post(
//       "https://oauth2.googleapis.com/token",
//       {
//         code,
//         client_id: envClientId,
//         client_secret: envClientSecret,
//         redirect_uri: redirect_uri, // Must match exactly
//         grant_type: "authorization_code"
//       },
//       { headers: { "Content-Type": "application/json" } }
//     );

//     const access_token = tokenData.access_token;

//     console.log("Access Id Token:", tokenData.id_token);

//     // Fetch user info
//     const { data: userInfo } = await axios.get(
//       `https://www.googleapis.com/oauth2/v2/userinfo`,
//       {
//         headers: {
//           Authorization: `Bearer ${access_token}`,
//         },
//       }
//     );
//     console.log("User Info:", userInfo);
//     res.send(userInfo);
//   } catch (err) {
//     console.error(err.response?.data || err.message);
//     res.status(500).send("OAuth failed");
//   }
// });