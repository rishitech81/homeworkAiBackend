const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
// const subject = require("./subject");
// const subscription = require("./subscription");
// const chatHistory = require("./chatHistory");

const user = sequelize.define("UserToken", {
    "id": {
        "type": DataTypes.STRING,
        "primaryKey": true,
        "allowNull": false
    },
    "accessToken": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "refreshToken": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "createdAt": {
        "type": DataTypes.DATE,
        "allowNull": true
    },
}, {
    "timestamps": false
});

// user.belongsTo(subscription, { "foreignKey": "userId", "as": "subscription" });
// user.belongsTo(subject, { "foreignKey": "userId", "as": "subject" });
// user.belongsTo(chatHistory, { "foreignKey": "userId", "as": "chatHistory" });

module.exports = user;
