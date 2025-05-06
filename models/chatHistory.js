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
    "subject": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "chapterName": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "title": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "chatContent": {
        "type": DataTypes.TEXT("long"),
        "allowNull": false,
        get() {
            const value = this.getDataValue("chatContent");
            try {
                return JSON.parse(value);
            } catch {
                return [];
            }
        },
        set(value) {
            this.setDataValue("chatContent", JSON.stringify(value));
        }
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

