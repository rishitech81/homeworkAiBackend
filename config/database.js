const Sequelize = require("sequelize");
const mysql = require("mysql2/promise");
const env = require("dotenv");
env.config();
var sequelize = {};

/**
 * If Database is not present
 * Here the Database Connection
 */
const init = async () => {
    const connection = await mysql.createConnection({
        "host": process.env.DB_HOST,
        "user": process.env.DB_ID,
        "password": process.env.DB_PASSWORD
    });
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\`;`);
}
init();

sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_ID, process.env.DB_PASSWORD, {
    "host": process.env.DB_HOST,
    "dialect": process.env.DB_DIALECT,
    "logging": false,
    "pool": { "max": 5, "min": 0, "idle": 1000 }
});

sequelize.authenticate()
    .then(() => {
        console.log(`Database is connected successfully`);
        sequelize.sync({ alter: true }).then(() => {
            console.log('Tables have been created or updated successfully.');
        });
    }).catch(error => {
        console.log(`Error: ${error}`);
    });

module.exports = sequelize;
