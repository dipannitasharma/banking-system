const mongoose = require('mongoose');


const tokenBlacklistSchema = new mongoose.Schema({
    token: {
        type: String,
        unique: [true, "Token already blacklisted"],
        required: [true, "Token is required"]
    }
},{
    timestamps: true
})

tokenBlacklistSchema.index({ createdAt: 1 }, { expireAfterSeconds: 3600 });

const tokenBlacklistModel = mongoose.model('tokenBlacklist', tokenBlacklistSchema);

module.exports = tokenBlacklistModel;