const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const staticFrequency = require("../static/frequency");

const userSubscription = sequelize.define("UserSubscription", {
    "id": {
        "type": DataTypes.STRING,
        "allowNull": false,
        "primaryKey": true
    },
    "userId": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "subscriptionId": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "type": {
        "type": DataTypes.STRING,
        "allowNull": true,
        "enum": [staticFrequency?.BASIC, staticFrequency?.PRO]
    },
    "activeDate": {
        "type": DataTypes.DATE,
        "allowNull": true
    },
    "expireDate": {
        "type": DataTypes.DATE,
        "allowNull": true
    },
    "durationInDays": {
        "type": DataTypes.INTEGER,
        "allowNull": true
    },
    "tokensBalance": {
        "type": DataTypes.INTEGER,
        "allowNull": true,
        "defaultValue": 0
    },
    "storage": {
        "type": DataTypes.DECIMAL(10, 2),
        "allowNull": true,
    },
    "status": {
        "type": DataTypes.STRING,
        "allowNull": true,
        "validate": {
            "isIn": [[staticFrequency?.UPCOMING, staticFrequency?.ACTIVE, staticFrequency?.EXPIRE, staticFrequency?.UPGRADE]]
        }
    },
    "expire": {
        "type": DataTypes.BOOLEAN,
        "allowNull": true,
        "defaultValue": false
    },
    "isUpgrade": {
        "type": DataTypes.BOOLEAN,
        "allowNull": true,
        "defaultValue": false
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

module.exports = userSubscription;
