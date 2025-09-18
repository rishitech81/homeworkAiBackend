const User = require("./user");
const UserSubscription = require("./userSubscription");
const UserToken = require("./userToken");
const Subscription = require("./subscription");
const Otp = require("./otp");
const ChatHistory = require("./chatHistory");
const ChatData = require("./chatData");
const Subject = require("./subject");
const UserSubject = require("./userSubject");
const SaveChat = require("./saveChat");
const DynamicContent = require("./dynamicContent");
const UsageHistory = require("./usageHistory");
// Define associations here
ChatHistory.belongsTo(User, { "foreignKey": "userId", "as": "User" });
ChatHistory.belongsTo(UserSubject, { "foreignKey": "subjectId", "as": "UserSubject" });
ChatHistory.hasMany(ChatData, { "foreignKey": "chatId", "as": "ChatData" });
UserSubscription.belongsTo(Subscription, { "foreignKey": "subscriptionId", "as": "Subscription" });
User.hasMany(UserSubscription, { "foreignKey": "userId", "as": "UserSubscription" });
User.hasMany(ChatData, { "foreignKey": "userId", "as": "ChatData" });
User.hasMany(UserSubject, { "foreignKey": "userId", "as": "UserSubject" });

SaveChat.belongsTo(UserSubject, { "foreignKey": "subjectId", "as": "subjectData" });

// Export all models
module.exports = {
  User,
  UserSubscription,
  UserToken,
  Subscription,
  Otp,
  ChatHistory,
  ChatData,
  Subject,
  UserSubject,
  SaveChat,
  DynamicContent,
  UsageHistory
};
