const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Subject = sequelize.define("Subject", {
    "id": {
        "type": DataTypes.STRING,
        "allowNull": false,
        "primaryKey": true,
    },
    "subject": {
        "type": DataTypes.STRING,
        "allowNull": false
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

module.exports = Subject;
