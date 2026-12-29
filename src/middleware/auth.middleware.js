const userModel = require("../models/users.model")

const jwt = require("jsonwebtoken")

const tokenBlacklistModel = require("../models/blacklist.model")


async function authMiddleware(req, res, next) {

    const token = req.cookies.token || req.headers.authorization?.split(" ")[1]

    if (!token) {
        return res.status(401).json({ message: "Access denied. No token provided." })
    }

    const isBlacklisted = await tokenBlacklistModel.findOne({ token })
    if (isBlacklisted) {
        return res.status(401).json({ message: "Access denied. Token is blacklisted." })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        const user = await userModel.findById(decoded.userId)
        req.user = user
        return next()
    } catch (error) {
        return res.status(400).json({ message: "Invalid token." })
    }
}


async function authSystemUserMiddleware(req, res, next) {
  const token = req.cookies.token || req.headers.authorization?.split(" ")[1]

  if (!token) {
      return res.status(401).json({ message: "Access denied. No token provided." })
  }
  const isBlacklisted = await tokenBlacklistModel.findOne({ token })
  if (isBlacklisted) {
      return res.status(401).json({ message: "Access denied. Token is blacklisted." })
  }
  
  try{
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await userModel.findById(decoded.userId).select("+systemUser")
    if(!user.systemUser){
      return res.status(403).json({ message: "Access denied. User is not a system user." })
    }
    req.user = user
    return next()
  } catch (error) {
    return res.status(400).json({ message: "Invalid token." })
  }
}

module.exports = {authMiddleware, authSystemUserMiddleware}