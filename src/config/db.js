const mongoose = require("mongoose");

let connectionPromise;

async function connectToDB() {
    const mongoUri = process.env.MONGO_URI
    if (!mongoUri) {
        throw new Error("MONGO_URI environment variable is required")
    }

    if (mongoose.connection.readyState === 1) {
        return mongoose.connection
    }

    if (mongoose.connection.readyState !== 2 || !connectionPromise) {
        connectionPromise = mongoose.connect(mongoUri).catch((error) => {
            connectionPromise = undefined
            throw error
        })
    }

    await connectionPromise
    console.log("server is connected to DB")
    return mongoose.connection
}


module.exports = connectToDB
