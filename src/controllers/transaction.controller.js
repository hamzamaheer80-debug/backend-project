const transactionModel = require("../models/transaction.models")
const ledgerModel = require("../models/ledger.model")
const accountModel = require("../models/account.model")
const emailService = require("../services/email.service")
const mongoose = require("mongoose");



/*
*-create a transaction
   -the transaction flow:
    * 1. validate request
    * 2. validate idempotencykey
    * 3. chect account status
    * 4. derive sender balence from ledger
    * 5. create transaction (PENDING)
    * 6. create DEBIT ledger entry
    * 7. create CREDIT ledger entry 
    * 8. mark transaction completed
    * 9. commit the MongoDB session
    * 10. send email notification
*/
async function createTransaction(req, res) {

    //validate request
    
    const { fromAccount, toAccount, amount, idempotencyKey } = req.body || {}

    if(!fromAccount || !toAccount || typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || typeof idempotencyKey !== "string" || !idempotencyKey.trim()) {
        return res.status(400).json({
            message: "fromAccount, toAccount, a positive amount, and idempotencyKey are required"
        })
    }

    if (!mongoose.isValidObjectId(fromAccount) || !mongoose.isValidObjectId(toAccount)) {
        return res.status(400).json({
            message: "Invalid fromAccount or toAccount"
        })
    }

    if (fromAccount === toAccount) {
        return res.status(400).json({
            message: "fromAccount and toAccount must be different"
        })
    }

    const fromUserAccount = await accountModel.findOne({
        _id: fromAccount,
        user: req.user._id
    })

    const toUserAccount = await accountModel.findOne({
        _id: toAccount
    })

    if (!fromUserAccount) {
        return res.status(404).json({
            message: "Source account not found"
        })
    }

    if (!toUserAccount) {
        return res.status(400).json({
            message: "Invalid destination account"
        })
    }

    //* 2. validate idempotencykey
    const isTransactionAlreadyExists = await transactionModel.findOne({
        idempotencyKey: idempotencyKey.trim()
    })
    if(isTransactionAlreadyExists) {
        if (isTransactionAlreadyExists.fromAccount.toString() !== fromAccount ||
            isTransactionAlreadyExists.toAccount.toString() !== toAccount ||
            isTransactionAlreadyExists.amount !== amount) {
            return res.status(409).json({
                message: "idempotencyKey was already used for a different transaction"
            })
        }

        if(isTransactionAlreadyExists.status === "COMPLETED"){
            return res.status(200).json({
                message: "transaction already exist",
                transaction: isTransactionAlreadyExists
            })
        }
        if(isTransactionAlreadyExists.status === "PENDING") {
            return res.status(200).json({
                message: "transaction is still processing"
            })
        }
        if(isTransactionAlreadyExists.status === "FAILED") {
            return res.status(500).json({
                message: "transaction process failed, please try again"
            })
        }
        if(isTransactionAlreadyExists.status === "REVERSED") {
            return res.status(500).json({
                message: "transaction was reversed, please try again"
            })
        }
        
    }
    //* 3. chect account status


    if(fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
         return res.status(400).json({
            message: "both fromAccount and toAccount must be active to process transaction"
         })
    }

    const session = await mongoose.startSession()
    let transaction
    let transactionAlreadyExists = false
    try{
        await session.withTransaction(async () => {
            const existingTransaction = await transactionModel.findOne({
                idempotencyKey: idempotencyKey.trim()
            }).session(session)

            if (existingTransaction) {
                if (existingTransaction.fromAccount.toString() !== fromAccount ||
                    existingTransaction.toAccount.toString() !== toAccount ||
                    existingTransaction.amount !== amount) {
                    const error = new Error("idempotencyKey was already used for a different transaction")
                    error.code = "IDEMPOTENCY_CONFLICT"
                    throw error
                }
                transaction = existingTransaction
                transactionAlreadyExists = true
                return
            }

            const balance = await fromUserAccount.getBalance(session)
            if (balance < amount) {
                const error = new Error("Insufficient funds")
                error.code = "INSUFFICIENT_FUNDS"
                throw error
            }

            transaction = (await transactionModel.create([{
                fromAccount,
                toAccount,
                amount,
                idempotencyKey: idempotencyKey.trim(),
                status: "PENDING"
            }], { session }))[0]

            await ledgerModel.create([{
                account: fromAccount,
                amount,
                transaction: transaction._id,
                type: "DEBIT"
            }], { session }) 
            await ledgerModel.create([{
                account: toAccount,
                amount,
                transaction: transaction._id,
                type: "CREDIT"
            }], { session })

            transaction = await transactionModel.findOneAndUpdate(
            { _id: transaction._id },
            { status: "COMPLETED" },
            { session, returnDocument: "after" }
        )
        })
    } catch (error) {
        if (error.code === "INSUFFICIENT_FUNDS") {
            return res.status(400).json({
                message: "Insufficient balance"
            })
        }
        if (error.code === "IDEMPOTENCY_CONFLICT") {
            return res.status(409).json({
                message: error.message
            })
        }
        console.error("Transaction failed:", error)
        return res.status(503).json({
            message: "Transaction could not be completed. Retry with the same idempotencyKey."
        })
    } finally {
        await session.endSession()
    }

    if (transactionAlreadyExists) {
        return res.status(200).json({
            message: "transaction already exist",
            transaction
        })
    }
    
    //* 10. send email notification
    let emailSent = true
    try {
        await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toAccount)
    } catch (error) {
        emailSent = false
        console.error("Transaction completed, but confirmation email failed:", error)
    }

    return res.status(201).json({
        message: "transaction completed successfully",
        transaction: transaction,
        emailSent
    })
}

async function createInitialFundsTransaction(req, res){
    const {toAccount, amount, idempotencyKey} = req.body || {}

    if(!toAccount || typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || typeof idempotencyKey !== "string" || !idempotencyKey.trim()){
        return res.status(400).json({
            message: "toAccount, a positive amount, and idempotencyKey are required"
        }) 
    }

    if (!mongoose.isValidObjectId(toAccount)) {
        return res.status(400).json({
            message: "Invalid toAccount"
        })
    }

    const existingTransaction = await transactionModel.findOne({
        idempotencyKey: idempotencyKey.trim()
    })
    if (existingTransaction) {
        if (existingTransaction.toAccount.toString() !== toAccount || existingTransaction.amount !== amount) {
            return res.status(409).json({
                message: "idempotencyKey was already used for a different transaction"
            })
        }
        return res.status(200).json({
            message: "Initial funds transaction already exists",
            transaction: existingTransaction
        })
    }

    const toUserAccount = await accountModel.findOne({
        _id: toAccount,
    })

    if(!toUserAccount) {
        return res.status(400).json({
            message: "invalid toAccount"
        })
    }

    const fromUserAccount = await accountModel.findOne({
        user: req.user._id
    })
    if(!fromUserAccount){
        return res.status(400).json({
            message: "system user account not found"
        })
    }
    let transaction;
    let transactionAlreadyExists = false
    const session = await mongoose.startSession()
    try {
        await session.withTransaction(async () => {
            const existing = await transactionModel.findOne({
                idempotencyKey: idempotencyKey.trim()
            }).session(session)

            if (existing) {
                if (existing.toAccount.toString() !== toAccount || existing.amount !== amount) {
                    const error = new Error("idempotencyKey was already used for a different transaction")
                    error.code = "IDEMPOTENCY_CONFLICT"
                    throw error
                }
                transaction = existing
                transactionAlreadyExists = true
                return
            }

            transaction = new transactionModel({
                fromAccount: fromUserAccount._id,
                toAccount: toUserAccount._id,
                amount,
                idempotencyKey: idempotencyKey.trim(),
                status: "PENDING"
            })
            await transaction.save({ session })

            await ledgerModel.create([{
                account: fromUserAccount._id,
                amount,
                transaction: transaction._id,
                type: "DEBIT"
            }], { session })

            await ledgerModel.create([{
                account: toUserAccount._id,
                amount,
                transaction: transaction._id,
                type: "CREDIT"
            }], { session })

            transaction.status = "COMPLETED"
            await transaction.save({ session })
        })
    } catch (error) {
        if (error.code === "IDEMPOTENCY_CONFLICT") {
            return res.status(409).json({
                message: error.message
            })
        }
        console.error("Initial funds transaction failed:", error)
        return res.status(503).json({
            message: "Initial funds transaction could not be completed. Retry with the same idempotencyKey."
        })
    } finally {
        await session.endSession()
    }

    if (transactionAlreadyExists) {
        return res.status(200).json({
            message: "Initial funds transaction already exists",
            transaction
        })
    }

    return res.status(201).json({
            message: "Initial funds transaction completed successfully",
            transaction: transaction
        })


}

module.exports = {
    createTransaction,
    createInitialFundsTransaction 
}