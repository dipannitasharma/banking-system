const userModel = require("../models/users.model")

const jwt = require("jsonwebtoken")
const emailService = require("../services/email.service")
const tokenBlacklistModel = require("../models/blacklist.model")



//user registration controller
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
res.cookie("token",token)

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

await emailService.sendRegistrationEmail(user.email,user.name)

}


//user login controller
async function userLoginController(req,res){
    const {email,password} = req.body
    const user = await userModel.findOne({email}).select("+password")

    if(!user){
        return res.status(401).json({ 
            message : "Invalid email or password",
        })
    }
    const isMatch = await user.comparePassword(password)
    if(!isMatch){
        return res.status(401).json({ 
            message : "Invalid email or password",
        })
    }

    const token = jwt.sign({userId:user._id},process.env.JWT_SECRET,{expiresIn:"3d"})
    res.cookie("token",token)

    res.status(200).json({
        user:{
            _id:user._id,
            email:user.email,
            name:user.name
        },
        token,
        message:"User logged in successfully",
        success:"success",
    })

}


async function userLogoutController(req,res){
    const token = req.cookies.token|| req.headers.authorization?.split(" ")[1]
    if(!token){
        return res.status(400).json({
            message:"Unauthorized",
            success:"failed"
        })
    }
    

    await tokenBlacklistModel.create({token:token})

    res.clearCookie("token")

    res.status(200).json({
        message:"User logged out successfully",
        success:"success"
    })


}
module.exports = {
    userRegisterController,
    userLoginController,
    userLogoutController
}