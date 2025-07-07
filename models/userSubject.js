const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const UserSubject = sequelize.define("UserSubject", {
    "id": {
        "type": DataTypes.STRING,
        "allowNull": false,
        "primaryKey": true,
    },
    "userId": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "subject": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "subjectImage": {
        "type": DataTypes.TEXT("long"),
        "allowNull": true
    },
    "chapterName": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    // "title": {
    //     "type": DataTypes.STRING,
    //     "allowNull": true,
    // },
    "createdAt": {
        "type": DataTypes.DATE,
        "allowNull": true,
    },
    "updatedAt": {
        "type": DataTypes.DATE,
        "allowNull": true,
    },
}, {
    "timestamps": false
});

module.exports = UserSubject;
