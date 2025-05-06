const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const staticUser = require("../static/user");

const user = sequelize.define("User", {
    "id": {
        "type": DataTypes.STRING,
        "primaryKey": true,
        "allowNull": false
    },
    "name": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "email": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "password": {
        "type": DataTypes.STRING,
        "allowNull": true,
    },
    "googleId": {
        type: DataTypes.STRING,
        "allowNull": true
    },
    "facebookId": {
        type: DataTypes.STRING,
        "allowNull": true
    },
    "appleId": {
        type: DataTypes.STRING,
        "allowNull": true
    },
    "provider": {
        type: DataTypes.STRING,
        "allowNull": true
    }, // "google", "facebook", "apple"
    "contactNumber": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "address": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "userType": {
        "type": DataTypes.STRING,
        "defaultValue": staticUser?.USER,
        "validate": {
            "isIn": [[staticUser?.ADMIN, staticUser?.USER]]
        }
    },
    "useSubscription": {
        "type": DataTypes.BOOLEAN,
        "defaultValue": false
    },
    "isActive": {
        "type": DataTypes.BOOLEAN,
        "allowNull": true,
        "defaultValue": true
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

module.exports = user;
