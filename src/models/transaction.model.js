const mongoose = require("mongoose")

const transactionSchema = new mongoose.Schema({
    fromAccount:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Account",
        required:[true , "transaction must have a from account"],
        index:true
    },
    toAccount:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Account",
        required:[true , "transaction must have a to account"],
        index:true
    },
    status:{
        type:String,
        enum:{
            values:["PENDING","COMPLETED","FAILED","REVERSED"],
            message:"status must be either PENDING, COMPLETED, FAILED or REVERSED"
        },
        default:"PENDING"
    },
    amount:{
        type:Number,
        required:[true , "transaction must have an amount"],
        min:[0 , "transaction amount must be positive or zero"]
    },
    idempotencyKey:{
        type:String,
        required:[true , "transaction must have an idempotency key"],
        index:true,
        unique:true
    }
},{
    timestamps:true
})


const transactionModel = mongoose.model("transaction", transactionSchema)

module.exports = transactionModel