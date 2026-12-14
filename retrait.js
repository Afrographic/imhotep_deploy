const express = require("express");
const router = express.Router();
const { Consts } = require("../consts.js");
const { DB } = require("../db");
const { FileHelper } = require("../tools/file_helper.js");
const { HelperFunction } = require("../tools/helper_function.js");
const { OwnerShipChecker } = require("../tools/ownership_function.js");
const { Security } = require("../tools/security.js");
const { serverError } = require("../tools/serverError.js");
const { Validator } = require("../tools/validator.js");
const Axios_Private = require("../tools/axios.js");
const { EmailService } = require("../tools/emailService.js");


// make a redrawal request
router.post("/retrait", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let retrait_created_date = new Date();
        let { retrait_amount, retrait_account } = req.body;
        if (!Validator.validateFields({ retrait_amount, retrait_account }, res)) {
            return;
        }

        if (parseInt(retrait_account) < 50000) {
            res.sendStatus(401);
            return;
        }

        let user_balance = await get_user_balance(user_id);

        if (user_balance == 0) {
            res.sendStatus(401);
            return;
        }

        if (user_balance < parseInt(retrait_amount)) {
            res.sendStatus(401);
            return;
        }

        await DB.post_data("insert into retrait(retrait_amount,retrait_account,retrait_created_date,user_id) values(:retrait_amount,:retrait_account,:retrait_created_date,:user_id)", { retrait_amount, retrait_account, retrait_created_date, user_id });

        let user_username = await get_username(user_id);

        await alert_admin(user_username, retrait_amount, retrait_account);

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

async function alert_admin(user_username, retrait_amount, retrait_account) {
    let ADMIN_EMAIL = "bruneltesse@gmail.com";
    EmailService.alert_admin_for_withdrawal_request(user_username, ADMIN_EMAIL, retrait_amount, retrait_account);
}

async function get_username(user_id) {
    let users = await DB.get_data("select user_username from user where user_id=:user_id", { user_id });
    return users[0].user_username;
}

async function get_user_balance(user_id) {
    let teachers = await DB.get_data("select teacher_balance from teacher where user_id=:user_id", { user_id });
    if (teachers.length == 0) {
        return 0;
    }
    return teachers[0].teacher_balance;
}

// confirm withdrawal
router.patch("/confirm_withdrawal/:retrait_id", Security.authenticateToken, async (req, res) => {
    try {
        let retrait_id = req.params.retrait_id;
        let user_id = req.body.user_data.user_id;
        let retrait_confirmed_date = new Date();
        if (!(await is_admin(user_id))) {
            res.sendStatus(401);
            return;
        }
        await DB.update_data("update retrait set retrait_confirmed = 1,retrait_confirmed_date=:retrait_confirmed_date where retrait_id=:retrait_id", { retrait_confirmed_date, retrait_id });

        // update user balance
        await update_user_balance(retrait_id);

        await notify_user_confirmed(retrait_id);
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

async function update_user_balance(retrait_id) {
    let data = await DB.get_data("select retrait_amount,user_id from retrait where retrait_id=:retrait_id", { retrait_id });
    if (data.length == 0) return;
    let retrait_amount = data[0].retrait_amount;
    let user_id = data[0].user_id;

    await DB.update_data("update teacher set teacher_balance=teacher_balance - :retrait_amount where user_id=:user_id", { retrait_amount, user_id });
}

async function notify_user_confirmed(retrait_id) {
    let users = await DB.get_data("select user_username,user_email,retrait_amount from user,retrait where retrait_id =:retrait_id and retrait.user_id = user.user_id", { retrait_id });
    if (users.length == 0) {
        return;
    }
    let user_username = users[0].user_username;
    let user_email = users[0].user_email;
    let retrait_amount = users[0].retrait_amount;

    EmailService.notify_user_for_confirm_withdrawal(user_username, user_email, retrait_amount);
}

// revoke withdrawal
router.patch("/revoke_withdrawal/:retrait_id", Security.authenticateToken, async (req, res) => {
    try {
        let retrait_id = req.params.retrait_id;
        let user_id = req.body.user_data.user_id;
        let retrait_revoked_date = new Date();
        if (!(await is_admin(user_id))) {
            res.sendStatus(401);
            return;
        }
        await DB.update_data("update retrait set retrait_revoked = 1,retrait_revoked_date=:retrait_revoked_date where retrait_id=:retrait_id", { retrait_revoked_date, retrait_id });
        await notify_user_revoked(retrait_id);
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

async function notify_user_revoked(retrait_id) {
    let users = await DB.get_data("select user_username,user_email,retrait_amount from user,retrait where retrait_id =:retrait_id and retrait.user_id = user.user_id", { retrait_id });
    if (users.length == 0) {
        return;
    }
    let user_username = users[0].user_username;
    let user_email = users[0].user_email;
    let retrait_amount = users[0].retrait_amount;

    EmailService.notify_user_for_revoked_withdrawal(user_username, user_email, retrait_amount);
}

async function is_admin(user_id) {
    let admins = await DB.get_data("select user_id from admin where user_id=:user_id", { user_id });
    return admins.length > 0;
}

// get teacher retraits by admin
router.get("/retrait/offset/:offset", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let offset = parseInt(req.params.offset);
        let limit = 15;

        if (!(await is_admin(user_id))) {
            res.sendStatus(401);
            return;
        }

        let retraits = await DB.get_data("Select user_username,user_avatar,retrait.* from retrait,user where retrait.user_id = user.user_id order by retrait_id DESC limit :limit offset :offset ", { offset, limit });

        res.send(retraits);
    } catch (error) {
        serverError(error, res);
    }
})


// get total retrait by admin
router.get("/total_retrait", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;

        if (!(await is_admin(user_id))) {
            res.sendStatus(401);
            return;
        }

        let total = await DB.get_data("Select count(retrait_id) as total from retrait ");

        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})



// get teacher retraits by teacher
router.get("/retrait/teacher/offset/:offset", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let offset = parseInt(req.params.offset);
        let limit = 15;

        let retraits = await DB.get_data("Select user_username,user_avatar,retrait.* from retrait,user where retrait.user_id = user.user_id and retrait.user_id = :user_id order by retrait_id DESC limit :limit offset :offset ", { offset, limit,user_id });

        res.send(retraits);
    } catch (error) {
        serverError(error, res);
    }
})


// get total retrait by teacher
router.get("/total_retrait/teacher", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;

        let total = await DB.get_data("Select count(retrait_id) as total from retrait where user_id = :user_id",{user_id});

        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})




module.exports = router;