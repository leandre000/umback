const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
    process.env.DB_NAME || 'umbrella_lms',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || 'leandre',
    {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5434,
        dialect: 'postgres',
        logging: process.env.NODE_ENV === 'development' ? console.log : false,
        pool: {
            max: 5,
            min: 0,
            acquire: 30000,
            idle: 10000
        }
    }
);

module.exports = sequelize;
