const express = require("express")
const cookieParser = require("cookie-parser")



const app = express()

app.use(express.json())
app.use(cookieParser())


// routes required
const authRouter = require("./routes/auth.routes")
const accountRouter = require("./routes/account.routes")
const transactionRouter = require("./routes/transaction.routes")

//use routes
app.get("/",(req,res)=>{
    res.send("Welcome to the Ledger API")
})

app.use("/api/auth", authRouter)
app.use("/api/accounts", accountRouter)
app.use("/api/transactions", transactionRouter)




module.exports = app