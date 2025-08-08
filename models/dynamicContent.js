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
        "allowNull": false,
        "enum":["intro","faq","terms_of_use","help_and_support","privacy_policy"]
    },
    "title": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "description": {
        "type": DataTypes.TEXT("long"),
        "allowNull": true,
    },
    "lightImage": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "darkImage": {
        "type": DataTypes.STRING,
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

