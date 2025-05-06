const User = require("./user");
const UserSubscription = require("./userSubscription");
const UserToken = require("./userToken");
const Subscription = require("./subscription");
const Otp = require("./otp");
const ChatHistory = require("./chatHistory");
const Subject = require("./subject");

// Define associations here
User.hasMany(UserSubscription, { "foreignKey": "userId", "as": "userSubscription" });
ChatHistory.belongsTo(User, { "foreignKey": "userId", "as": "user" });
UserSubscription.belongsTo(Subscription, { "foreignKey": "subscriptionId", "as": "subscription" });
User.hasMany(ChatHistory, { "foreignKey": "userId", "as": "userPrompt" });

// Export all models
module.exports = {
  User,
  UserSubscription,
  UserToken,
  Subscription,
  Otp,
  ChatHistory,
  Subject
};
