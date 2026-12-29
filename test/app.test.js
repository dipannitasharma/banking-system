const assert = require("node:assert/strict")
const { after, afterEach, beforeEach, test } = require("node:test")
const jwt = require("jsonwebtoken")

process.env.JWT_SECRET = "endpoint-test-secret"

const app = require("../src/app")
const mongoose = require("mongoose")
const userModel = require("../src/models/users.model")
const accountModel = require("../src/models/account.model")
const transactionModel = require("../src/models/transaction.model")
const ledgerModel = require("../src/models/ledger.model")
const tokenBlacklistModel = require("../src/models/blacklist.model")
const emailService = require("../src/services/email.service")

const userId = "64b000000000000000000001"
const systemUserId = "64b000000000000000000002"
const accountId = "64b000000000000000000003"
const recipientAccountId = "64b000000000000000000004"

let server
let baseUrl
let accounts
let registeredUser
let systemUser
let blacklistedTokens
let existingTransaction
let transactionPrototypeSave
let sessionPrototypeStart

function makeUser(id, email, isSystemUser = false) {
    return {
        _id: id,
        email,
        name: isSystemUser ? "System" : "Test User",
        systemUser: isSystemUser,
        comparePassword: async (password) => password === "correct-password"
    }
}

function makeAccount(id, user, balance = 0) {
    return { _id: id, user, status: "ACTIVE", getBalance: async () => balance }
}

function authHeader(id = userId) {
    const token = jwt.sign({ userId: id }, process.env.JWT_SECRET)
    return { authorization: `Bearer ${token}` }
}

async function request(path, { method = "GET", body, headers = {} } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            connection: "close",
            ...(body ? { "content-type": "application/json" } : {}),
            ...headers
        },
        body: body ? JSON.stringify(body) : undefined
    })
    const text = await response.text()
    return {
        status: response.status,
        body: text
            ? response.headers.get("content-type")?.includes("application/json")
                ? JSON.parse(text)
                : text
            : null,
        headers: response.headers
    }
}

beforeEach(async () => {
    accounts = new Map([
        [accountId, makeAccount(accountId, userId, 100)],
        [recipientAccountId, makeAccount(recipientAccountId, systemUserId, 0)]
    ])
    registeredUser = null
    systemUser = makeUser(systemUserId, "system@example.com", true)
    blacklistedTokens = new Set()
    existingTransaction = null

    const user = makeUser(userId, "user@example.com")
    userModel.findOne = (query) => {
        const found = registeredUser && registeredUser.email === query.email
            ? registeredUser
            : query.email === user.email ? user : null
        const result = Promise.resolve(found)
        result.select = async () => found
        return result
    }
    userModel.create = async (data) => {
        registeredUser = { ...user, ...data }
        return registeredUser
    }
    userModel.findById = (id) => {
        const found = id === systemUserId ? systemUser : id === userId ? user : null
        const result = Promise.resolve(found)
        result.select = async () => found
        return result
    }

    accountModel.create = async ({ user: owner }) => {
        const account = makeAccount("64b000000000000000000005", owner)
        accounts.set(account._id, account)
        return account
    }
    accountModel.find = async ({ user: owner }) =>
        [...accounts.values()].filter((account) => account.user === owner)
    accountModel.findOne = async (query) => {
        if (query._id) {
            const account = accounts.get(query._id)
            return account && (!query.user || account.user === query.user) ? account : null
        }
        return [...accounts.values()].find((account) => account.user === query.user) || null
    }

    transactionModel.findOne = async ({ idempotencyKey }) =>
        existingTransaction?.idempotencyKey === idempotencyKey ? existingTransaction : null
    transactionModel.create = async ([data]) => {
        existingTransaction = { _id: "64b000000000000000000006", ...data }
        return [existingTransaction]
    }
    transactionModel.findOneAndUpdate = async (_query, update) => {
        Object.assign(existingTransaction, update)
    }
    ledgerModel.create = async () => []

    tokenBlacklistModel.findOne = async ({ token }) =>
        blacklistedTokens.has(token) ? { token } : null
    tokenBlacklistModel.create = async ({ token }) => blacklistedTokens.add(token)

    emailService.sendRegistrationEmail = async () => {}
    emailService.sendTransactionEmail = async () => {}

    sessionPrototypeStart = mongoose.startSession
    mongoose.startSession = async () => ({
        startTransaction() {},
        async commitTransaction() {},
        endSession() {}
    })
    transactionPrototypeSave = transactionModel.prototype.save
    transactionModel.prototype.save = async function () {}

    server = app.listen(0)
    await new Promise((resolve) => server.once("listening", resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterEach(async () => {
    server.closeAllConnections()
    await new Promise((resolve, reject) =>
        server.close((error) => error ? reject(error) : resolve())
    )
    mongoose.startSession = sessionPrototypeStart
    if (transactionPrototypeSave) {
        transactionModel.prototype.save = transactionPrototypeSave
    } else {
        delete transactionModel.prototype.save
    }
})

after(() => {
    mongoose.disconnect()
})

test("GET / returns the API welcome message", async () => {
    const response = await request("/")
    assert.equal(response.status, 200)
    assert.equal(response.body, "Welcome to the Ledger API")
})

test("registration rejects duplicate email and registers a new user", async () => {
    registeredUser = makeUser(userId, "user@example.com")
    const duplicate = await request("/api/auth/register", {
        method: "POST",
        body: { email: "user@example.com", name: "Test User", password: "correct-password" }
    })
    assert.equal(duplicate.status, 422)

    registeredUser = null
    const response = await request("/api/auth/register", {
        method: "POST",
        body: { email: "new@example.com", name: "New User", password: "correct-password" }
    })
    assert.equal(response.status, 201)
    assert.equal(response.body.user.email, "new@example.com")
    assert.match(response.headers.get("set-cookie"), /token=/)
})

test("login rejects bad credentials and issues a token for valid credentials", async () => {
    const invalid = await request("/api/auth/login", {
        method: "POST",
        body: { email: "user@example.com", password: "wrong-password" }
    })
    assert.equal(invalid.status, 401)

    const valid = await request("/api/auth/login", {
        method: "POST",
        body: { email: "user@example.com", password: "correct-password" }
    })
    assert.equal(valid.status, 200)
    assert.ok(valid.body.token)
})

test("logout requires a token, blacklists it, and clears the cookie", async () => {
    const unauthorized = await request("/api/auth/logout", { method: "POST" })
    assert.equal(unauthorized.status, 400)

    const token = jwt.sign({ userId }, process.env.JWT_SECRET)
    const response = await request("/api/auth/logout", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` }
    })
    assert.equal(response.status, 200)
    assert.ok(blacklistedTokens.has(token))
    assert.match(response.headers.get("set-cookie"), /token=;/)
})

test("account endpoints create, list, and return balances only for authenticated users", async () => {
    const unauthorized = await request("/api/accounts")
    assert.equal(unauthorized.status, 401)

    const created = await request("/api/accounts", {
        method: "POST",
        headers: authHeader()
    })
    assert.equal(created.status, 201)

    const listed = await request("/api/accounts", { headers: authHeader() })
    assert.equal(listed.status, 200)
    assert.equal(listed.body.accounts.length, 2)

    const balance = await request(`/api/accounts/balance/${accountId}`, {
        headers: authHeader()
    })
    assert.equal(balance.status, 200)
    assert.equal(balance.body.balance, 100)

    const missing = await request("/api/accounts/balance/64b000000000000000000099", {
        headers: authHeader()
    })
    assert.equal(missing.status, 404)
})

test("transaction endpoint validates inputs and processes an authenticated transfer", async () => {
    const unauthorized = await request("/api/transactions", {
        method: "POST",
        body: {}
    })
    assert.equal(unauthorized.status, 401)

    const missingFields = await request("/api/transactions", {
        method: "POST",
        headers: authHeader(),
        body: {}
    })
    assert.equal(missingFields.status, 400)

    const success = await request("/api/transactions", {
        method: "POST",
        headers: authHeader(),
        body: {
            fromAccount: accountId,
            toAccount: recipientAccountId,
            amount: 25,
            idempotencyKey: "transfer-test-1"
        }
    })
    assert.equal(success.status, 201)
    assert.equal(success.body.transaction.status, "COMPLETED")
})

test("initial-funds endpoint rejects ordinary users and accepts system users", async () => {
    const forbidden = await request("/api/transactions/system/initial-funds", {
        method: "POST",
        headers: authHeader(),
        body: {}
    })
    assert.equal(forbidden.status, 403)

    const missingFields = await request("/api/transactions/system/initial-funds", {
        method: "POST",
        headers: authHeader(systemUserId),
        body: {}
    })
    assert.equal(missingFields.status, 400)

    const success = await request("/api/transactions/system/initial-funds", {
        method: "POST",
        headers: authHeader(systemUserId),
        body: {
            toAccount: recipientAccountId,
            amount: 50,
            idempotencyKey: "initial-funds-test-1"
        }
    })
    assert.equal(success.status, 201)
    assert.equal(success.body.transaction.status, "COMPLETED")
})
