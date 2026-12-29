const express = require("express");
const authMiddleware = require("../middleware/auth.middleware")
const accountController = require("../controller/account.controller")
const router = express.Router();





/**
 * POST /api/accounts/
 * create a new account
 */
router.post("/", authMiddleware.authMiddleware, accountController.createAccountController)
/**
 * GET /api/accounts/
 * get all accounts for the current user
 */
router.get("/", authMiddleware.authMiddleware, accountController.getUsersAccountsController)
/**
 * GET /api/accounts/balance/:accountId
 * get the balance of a specific account
 */
router.get("/balance/:accountId", authMiddleware.authMiddleware, accountController.getAccountBalanceController)


module.exports = router;