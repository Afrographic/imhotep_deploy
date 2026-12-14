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

router.post("/payment", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let payment_id = req.body.payment_id ?? 0;
        let payment_created_date = new Date();


        if (payment_id == 0) {
            res.sendStatus(400);
            return;
        }

        await DB.post_data("insert into payment(payment_id,payment_created_date,user_id) values(:payment_id,:payment_created_date,:user_id)", { payment_id, payment_created_date, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;