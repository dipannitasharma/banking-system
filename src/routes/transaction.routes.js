const {Router} = require('express');
const transactionRoutes = Router();
const authMiddleware = require("../middleware/auth.middleware")
const transactionController = require("../controller/transaction.controller")


/**
 * POST /api/transactions/
 * Creates a new transaction.
 */

transactionRoutes.post('/', authMiddleware.authMiddleware, transactionController.createTransaction);


/**
 * POST /api/transactions/system/initial-funds
 * Gets all transactions.
 */

transactionRoutes.post('/system/initial-funds', authMiddleware.authSystemUserMiddleware, transactionController.createInitialFundsTransaction);

module.exports = transactionRoutes;