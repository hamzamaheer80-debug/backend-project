require('dotenv').config();
const app = require("./src/app");
const connectToDB = require("./src/config/db");

async function startServer() {
    await connectToDB()

    const port = process.env.PORT || 3000
    app.listen(port, () => {
        console.log(`server is running on port ${port}`)
    })
}

startServer().catch((error) => {
    console.error("Failed to start server:", error)
    process.exitCode = 1
})