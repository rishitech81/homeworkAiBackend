const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ChatData = sequelize.define("ChatData", {
    "id": {
        "type": DataTypes.STRING,
        "primaryKey": true,
        "allowNull": false
    },
    "userId": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "chatId": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "question": {
        "type": DataTypes.TEXT("long"),
        "allowNull": true,
    },
    "answer": {
        "type": DataTypes.TEXT("long"),
        "allowNull": true,
    },
    "file": {
        "type": DataTypes.STRING,
        "allowNull": true,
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

module.exports = ChatData;

