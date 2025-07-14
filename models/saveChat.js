const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SaveChat = sequelize.define("SaveChat", {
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
    "subjectId": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "chatData": {
        "type": DataTypes.JSON,
        "allowNull": true
    },
    "notes": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "isBookMark": {
        "type": DataTypes.BOOLEAN,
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

module.exports = SaveChat;

