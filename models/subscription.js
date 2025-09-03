const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const staticFrequency = require("../static/frequency");

const Subscription = sequelize.define("Subscription", {
  "id": {
    "type": DataTypes.STRING,
    "allowNull": false,
    "primaryKey": true
  },
  "title": {
    "type": DataTypes.STRING,
    "allowNull": true
  },
  "description": {
    "type": DataTypes.STRING,
    "allowNull": true
  },
  "price": {
    "type": DataTypes.FLOAT,
    "allowNull": true
  },
  "frequency": {
    "type": DataTypes.STRING,
    "allowNull": true,
    "validate": {
      "isIn": [[staticFrequency?.MONTHLY, staticFrequency?.YEARLY, staticFrequency?.QUARTERLY, staticFrequency?.HALF_YEARLY]]
    }
  },
  "currency": {
    "type": DataTypes.STRING,
    "allowNull": true
  },
  "features": {
    "type": DataTypes.TEXT("long"),
    "allowNull": false,
    get() {
      const rawValue = this.getDataValue("features");
      try {
        return JSON.parse(rawValue);
      } catch (err) {
        return [];
      }
    },
    set(value) {
      this.setDataValue("features", JSON.stringify(value));
    }
  },
  "type": {
    "type": DataTypes.STRING,
    "allowNull": true,
    "enum": [staticFrequency?.BASIC, staticFrequency?.PRO]
  },
  "isActive": {
    "type": DataTypes.BOOLEAN,
    "allowNull": true,
    "defaultValue": true
  },
  "tokensBalance": {
    "type": DataTypes.INTEGER,
    "allowNull": true,
    "defaultValue": 0
  },
  "storage": {
    "type": DataTypes.FLOAT,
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

module.exports = Subscription;
