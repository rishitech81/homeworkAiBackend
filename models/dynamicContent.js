const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const dynamicContentData = sequelize.define("dynamicContentData", {
    "id": {
        "type": DataTypes.STRING,
        "primaryKey": true,
        "allowNull": false
    },
    "type": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "title": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "description": {
        "type": DataTypes.TEXT("long"),
        "allowNull": true,
    },
    "dynamicImage": {
        "type": DataTypes.TEXT("long"),
        "allowNull": true,
    },
    // "file": {
    //     "type": DataTypes.STRING,
    //     "allowNull": true,
    // },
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

module.exports = dynamicContentData;

