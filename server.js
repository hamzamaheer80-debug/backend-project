require('dotenv').config();
const app = require("./src/app");
const connectToDB = require("./src/config/db");
const emailService = require("./src/services/email.service");

async function startServer() {
    await connectToDB()

    const port = process.env.PORT || 3000
    app.listen(port, () => {
        console.log(`server is running on port ${port}`)
    })
}

emailService.verifyEmailTransporter().catch((error) => {
    console.error("Email server verification failed:", error)
})

startServer().catch((error) => {
    console.error("Failed to start server:", error)
    process.exitCode = 1
})