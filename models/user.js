const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const staticUser = require("../static/user");
const staticProvider = require("../static/provider");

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
        "allowNull": false,
        // "unique": true,
    },
    "password": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "provider": {
        "type": DataTypes.STRING,
        "allowNull": true,
        "validate": {
            "isIn": [[staticProvider?.GOOGLE, staticProvider?.APPLE, staticProvider?.FACEBOOK]]
        }
    },
    "contactNumber": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "profilePic": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "address": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "state": {
        "type": DataTypes.STRING,
        "allowNull": true
    },
    "grade": {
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
    "isDeleted": {
        "type": DataTypes.BOOLEAN,
        "allowNull": true,
        "defaultValue": false
    },
    "verifyOtp": {
        "type": DataTypes.BOOLEAN,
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

module.exports = user;
