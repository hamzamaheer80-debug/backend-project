const express = require('express');
const cookieParser = require("cookie-parser");
const connectToDB = require("./config/db");


const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(async (req, res, next) => {
    try {
        await connectToDB()
        next()
    } catch (error) {
        console.error("Database connection failed:", error)
        res.status(503).json({ message: "Database unavailable" })
    }
});

// routes required

const authRouter = require("./routes/auth.routes");
const accountRouter = require("./routes/account.routes")
const transactionRoutes = require("./routes/transaction.routes")
//use routes

app.get("/", (req, res) => {
    res.send("ledger service is up and running")
})


app.use("/api/auth", authRouter)
app.use("/api/accounts", accountRouter)
app.use("/api/transactions", transactionRoutes)

app.use((err, req, res, next) => {
    console.error("Request failed:", err)

    if (res.headersSent) {
        return next(err)
    }

    if (err.code === 11000) {
        return res.status(409).json({ message: "A record with this value already exists" })
    }

    if (err.status === 400 || err.name === "ValidationError" || err.name === "CastError") {
        return res.status(400).json({ message: err.message })
    }

    res.status(500).json({ message: "Internal server error" })
})


module.exports = app   