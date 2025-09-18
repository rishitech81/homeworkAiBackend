const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const UsageHistory = sequelize.define("usageHistory", {
    id: {
        type: DataTypes.STRING,
        primaryKey: true,
        allowNull: false
    },
    userId: {
        type: DataTypes.STRING,
        allowNull: false
    },
    chatId: {
        type: DataTypes.STRING,
        allowNull: false
    },
    subscriptionId: {
        type: DataTypes.STRING,
        allowNull: false
    },
    usedTokens: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    usedStorage: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    createdAt: {
        type: DataTypes.DATE,
        allowNull: true
    },
    updatedAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    timestamps: false
});

module.exports = UsageHistory;
