const userModel = require("../models/users.model")

const jwt = require("jsonwebtoken")



async function userRegisterController(req,res){
    const {email,name,password} = req.body
    const isExists = await userModel.findOne({
        email
    })
if(isExists){
    return res.status(422).json({
        message:"Email already exists",
        success:"failed",
    })
}

const user = await userModel.create({
    email,name,password    
})


const token = jwt.sign({userId:user._id},process.env.JWT_SECRET,{expiresIn:"3d"})
res.cookies("token",token)

res.status(201).json({
    user:{
        _id:user._id,
        email:user.email,
        name:user.name
    },
    token,
    message:"User registered successfully",
    success:"success",
    
})

}
module.exports = {
    userRegisterController
}