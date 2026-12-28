const {Router} = require('express');
const transactionRoutes = Router();
const authMiddleware = require("../middleware/auth.middleware")
const transactionController = require("../controller/transaction.controller")


/**
 * POST /api/transactions/
 * Creates a new transaction.
 */

transactionRoutes.post('/', authMiddleware.authMiddleware, transactionController.createTransaction);


module.exports = transactionRoutes;