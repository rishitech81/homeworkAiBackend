const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Otp = sequelize.define("Otp", {
    "id": {
        "type": DataTypes.STRING,
        "allowNull": false,
        "primaryKey": true,
    },
    "userId": {
        "type": DataTypes.STRING,
        "allowNull": false
    },
    "email": {
        "type": DataTypes.STRING,
        "allowNull": false,
    },
    "otp": {
        "type": DataTypes.INTEGER,
        "allowNull": false,
    },
    "expiresAt": {
        "type": DataTypes.DATE,
        "allowNull": true,
    },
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

module.exports = Otp;
