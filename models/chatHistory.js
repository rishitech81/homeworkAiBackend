const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ChatHistory = sequelize.define("ChatHistory", {
    "id": {
        "type": DataTypes.STRING,
        "primaryKey": true,
        "allowNull": false
    },
    "userId": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "subjectId": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "todayChatsCount": {
        "type": DataTypes.TEXT("long"),
        "allowNull": true,
        "default":0
    },
    "createdAt": {
        "type": DataTypes.DATE,
        "allowNull": true
    },
    "updatedAt": {
        "type": DataTypes.DATE,
        "allowNull": true
    }
}, {
    "timestamps": false
});

module.exports = ChatHistory;

